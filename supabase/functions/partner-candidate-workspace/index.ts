import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.57.0';
const allowedOrigins=new Set(['https://www.vorlen.co.uk','https://vorlen.co.uk','http://localhost:5173','http://127.0.0.1:5173',...(Deno.env.get('VORLEN_TEST_ALLOWED_ORIGINS')||'').split(',').map(origin=>origin.trim()).filter(Boolean)]);
const corsFor=(req:Request)=>{const origin=req.headers.get('Origin')||'';return{'Access-Control-Allow-Origin':allowedOrigins.has(origin)?origin:'https://www.vorlen.co.uk','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsFor(req),'Content-Type':'application/json','Cache-Control':'no-store'}});
const clean=(v:unknown,max=10000)=>{const s=String(v??'').trim();return s?s.slice(0,max):null};
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsFor(req)});
 if(req.method!=='POST')return json(req,{error:'Method not allowed'},405);
 try{
  const auth=req.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer '))return json(req,{error:'Authentication required'},401);
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const userDb=createClient(url,anon,{global:{headers:{Authorization:auth}}}),service=createClient(url,serviceKey);
  const{data:{user},error:authError}=await userDb.auth.getUser();if(authError||!user)return json(req,{error:'Authentication required'},401);
  const{data:profile,error:profileError}=await service.from('profiles').select('company_id,role').eq('id',user.id).maybeSingle();if(profileError)throw profileError;
  if(!profile?.company_id||profile.role!=='partner')return json(req,{error:'Partner access required'},403);
  const[{data:pp,error:ppe},{data:onb,error:onbe},{data:processing,error:processingError}]=await Promise.all([
    service.from('partner_profiles').select('active,specialism').eq('user_id',user.id).eq('company_id',profile.company_id).maybeSingle(),
    service.from('partner_onboarding').select('status').eq('partner_id',user.id).eq('company_id',profile.company_id).maybeSingle(),
    service.rpc('candidate_processing_allowed',{p_company_id:profile.company_id})
  ]);
  if(ppe)throw ppe;if(onbe)throw onbe;if(processingError)throw processingError;
  if(!pp?.active||onb?.status!=='active'||!['candidate_sourcer','hybrid'].includes(pp.specialism||''))return json(req,{error:'Candidate sourcing access required'},403);
  if(processing!==true)return json(req,{error:'Candidate processing is not currently active.'},409);
  const body=await req.json().catch(()=>({})),action=String(body?.action||'get'),candidateId=String(body?.candidate_id||'').trim();
  // Preserve contact timing on a shared or reassigned candidate without
  // disclosing another partner's notes, job references or private metadata.
  const visibleEvents=(rows:any[])=>rows.flatMap((row:any)=>{
    const {partner_id,...event}=row;
    if(partner_id===user.id)return [event];
    if(!['phone','email','sms','linkedin','meeting'].includes(event.channel))return [];
    return [{id:event.id,candidate_id:event.candidate_id,event_type:event.event_type,
      channel:event.channel,occurred_at:event.occurred_at,direction:event.direction,
      subject:'Contact recorded',summary:'Details restricted to the recording partner.'}];
  });
  if(action==='communication_feed'){
    const ar=await service.from('partner_assignments').select('candidate_id').eq('company_id',profile.company_id).eq('partner_id',user.id).is('completed_at',null).not('candidate_id','is',null);
    if(ar.error)throw ar.error;
    const ids=[...new Set((ar.data||[]).map((a:any)=>a.candidate_id).filter(Boolean))] as string[];
    if(!ids.length)return json(req,{events:[]});
    const [er,cr]=await Promise.all([
      service.from('partner_communication_events').select('id,partner_id,candidate_id,job_id,event_type,channel,direction,subject,summary,occurred_at,metadata').eq('company_id',profile.company_id).in('candidate_id',ids).order('occurred_at',{ascending:false}).limit(150),
      service.from('candidates').select('id,full_name').eq('company_id',profile.company_id).in('id',ids).is('erased_at',null)
    ]);
    if(er.error)throw er.error;if(cr.error)throw cr.error;
    const names=new Map((cr.data||[]).map((c:any)=>[c.id,c.full_name]));
    return json(req,{events:visibleEvents(er.data||[]).filter((e:any)=>names.has(e.candidate_id)).map((e:any)=>({...e,candidate_name:names.get(e.candidate_id)}))});
  }
  if(action==='calendar'){
    const now=new Date(),start=new Date(now.getTime()-30*864e5).toISOString(),end=new Date(now.getTime()+120*864e5).toISOString();
    const assignment=await service.from('partner_assignments').select('candidate_id').eq('company_id',profile.company_id).eq('partner_id',user.id).is('completed_at',null).not('candidate_id','is',null);
    if(assignment.error)throw assignment.error;
    const ids=[...new Set((assignment.data||[]).map((x:any)=>x.candidate_id).filter(Boolean))] as string[];
    const tasks=await service.from('partner_tasks').select('id,title,description,due_at,status,candidate_id,job_id').eq('company_id',profile.company_id).eq('partner_id',user.id).gte('due_at',start).lte('due_at',end).order('due_at',{ascending:true}).limit(250);
    if(tasks.error)throw tasks.error;
    let interviews:any[]=[];
    if(ids.length){
      const meetings=await service.from('interviews').select('id,candidate_id,job_id,scheduled_at,duration_minutes,status,meeting_url').eq('company_id',profile.company_id).in('candidate_id',ids).gte('scheduled_at',start).lte('scheduled_at',end).order('scheduled_at',{ascending:true}).limit(250);
      if(meetings.error)throw meetings.error;interviews=meetings.data||[];
    }
    return json(req,{tasks:tasks.data||[],interviews});
  }
  if(!candidateId)return json(req,{error:'Candidate is required'},400);
  const assigned=await service.from('partner_assignments').select('id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).is('completed_at',null).limit(1);
  if(assigned.error)throw assigned.error;if(!assigned.data?.length)return json(req,{error:'Assigned candidate required'},403);
  const{data:candidate,error:candidateError}=await service.from('candidates').select('id,full_name,email,phone,location,linkedin_url,stage,next_action,next_action_at,resume_path,work_seeker_terms_agreed_at,work_seeker_terms_evidence,postal_address,date_of_birth,under_22,experience_summary,training_qualifications,authorisations,created_at,erased_at').eq('id',candidateId).eq('company_id',profile.company_id).maybeSingle();
  if(candidateError)throw candidateError;if(!candidate||candidate.erased_at)return json(req,{error:'Candidate not found'},404);

  if(action==='get'){
    const results=await Promise.all([
      service.from('partner_candidate_pipeline').select('id,job_id,stage,notes,next_action,next_action_at,manager_status,manager_notes,recommended_at,reviewed_at,updated_at').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).order('updated_at',{ascending:false}),
      service.from('applications').select('id,job_id,status,source,submitted_at,source_details,willingness_evidence,suitability_evidence,qualification_verification_evidence').eq('company_id',profile.company_id).eq('candidate_id',candidateId).order('submitted_at',{ascending:false}),
      service.from('candidate_submissions').select('id,job_id,status,client_decision,client_feedback,client_rating,submitted_at,client_decision_at').eq('company_id',profile.company_id).eq('candidate_id',candidateId).order('created_at',{ascending:false}),
      service.from('interviews').select('id,job_id,client_id,scheduled_at,duration_minutes,meeting_url,status,recruiter_notes,client_notes,updated_at').eq('company_id',profile.company_id).eq('candidate_id',candidateId).order('scheduled_at',{ascending:false}),
      service.from('partner_communication_events').select('id,partner_id,job_id,event_type,channel,direction,subject,summary,occurred_at,metadata').eq('company_id',profile.company_id).eq('candidate_id',candidateId).order('occurred_at',{ascending:false}).limit(100),
      service.from('partner_tasks').select('id,job_id,title,description,task_type,due_at,priority,status,completed_at,candidate_callback').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).order('due_at',{ascending:true,nullsFirst:false}),
      service.from('partner_candidate_offers').select('id,job_id,status,offer_type,salary,currency,proposed_start_date,evidence,notes,placement_review_status,placement_id,created_at,updated_at').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).order('updated_at',{ascending:false}),
      service.from('partner_attributions').select('placement_id,attribution_type').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('status','active').in('attribution_type',['placement_owner','client_commission_owner','candidate_commission_owner']).not('placement_id','is',null)
    ]);
    for(const r of results)if(r.error)throw r.error;
    const[pipeline,apps,subs,interviews,events,tasks,offers,attrs]=results.map(r=>r.data||[]);
    const jobIds=[...new Set([...pipeline,...apps,...subs,...interviews].map((x:any)=>x.job_id).filter(Boolean))] as string[];
    const jr=jobIds.length?await service.from('jobs').select('id,client_id,title,status,location,qualification_verification_required,works_with_vulnerable_people').eq('company_id',profile.company_id).in('id',jobIds):{data:[],error:null};if(jr.error)throw jr.error;
    const jobs=jr.data||[],clientIds=[...new Set(jobs.map((x:any)=>x.client_id).filter(Boolean))] as string[];
    const cr=clientIds.length?await service.from('clients').select('id,company_name').eq('company_id',profile.company_id).in('id',clientIds):{data:[],error:null};if(cr.error)throw cr.error;
    const placementIds=[...new Set((attrs||[]).map((x:any)=>x.placement_id).filter(Boolean))] as string[];
    const pr=placementIds.length?await service.from('placements').select('id,client_id,job_id,candidate_id,start_date,annual_salary,fee_amount,currency,invoice_status,guarantee_end,created_at').eq('company_id',profile.company_id).eq('candidate_id',candidateId).in('id',placementIds):{data:[],error:null};if(pr.error)throw pr.error;
    return json(req,{candidate,pipeline,qualification_applications:apps.filter((a:any)=>pipeline.some((p:any)=>p.job_id===a.job_id)).map((a:any)=>({id:a.id,job_id:a.job_id,willingness_evidence:a.willingness_evidence,suitability_evidence:a.suitability_evidence,qualification_verification_evidence:a.qualification_verification_evidence,source_details:{candidate_sharing_authorisation:a.source_details?.candidate_sharing_authorisation||null},jobs:jobs.find((j:any)=>j.id===a.job_id)||null})),applications:apps.map((a:any)=>({id:a.id,job_id:a.job_id,status:a.status,source:a.source,submitted_at:a.submitted_at})),confirmed_introductions:apps.filter((a:any)=>Boolean(a.source_details?.candidate_sharing_authorisation)).map((a:any)=>a.job_id),submissions:subs,interviews,events:visibleEvents(events),tasks,offers,placements:pr.data||[],jobs,clients:cr.data||[]});
  }

  if(action==='qualification_update_details'){
    const input=body?.details||{},name=clean(input.full_name,180);
    if(!name)return json(req,{error:'Candidate name is required'},400);
    const email=clean(input.email,240),phone=clean(input.phone,80);
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(req,{error:'Invalid candidate email'},400);
    const postalAddress=clean(input.postal_address,500),dob=clean(input.date_of_birth,10),ageDeclaration=input.under_22;
    if(dob&&(!/^\\d{4}-\\d{2}-\\d{2}$/.test(dob)||Number.isNaN(Date.parse(dob))||new Date(dob).toISOString().slice(0,10)!==dob||dob>new Date().toISOString().slice(0,10)))return json(req,{error:'Enter a valid past date of birth.'},400);
    if(ageDeclaration!==null&&ageDeclaration!==undefined&&typeof ageDeclaration!=='boolean')return json(req,{error:'Select yes, no or not confirmed for the under-22 declaration.'},400);
    if(dob&&typeof ageDeclaration==='boolean'){const today=new Date(),birth=new Date(dob+'T00:00:00Z');let years=today.getUTCFullYear()-birth.getUTCFullYear();if(today.getUTCMonth()<birth.getUTCMonth()||(today.getUTCMonth()===birth.getUTCMonth()&&today.getUTCDate()<birth.getUTCDate()))years--;if((years<22)!==ageDeclaration)return json(req,{error:'Under-22 declaration does not agree with the recorded date of birth.'},400)}
    const fields={full_name:name,email,phone,location:clean(input.location,240),linkedin_url:clean(input.linkedin_url,500),postal_address:postalAddress,date_of_birth:dob,under_22:ageDeclaration??null};
    const updated=await service.from('candidates').update(fields).eq('id',candidateId).eq('company_id',profile.company_id).is('erased_at',null).select('id').maybeSingle();
    if(updated.error)throw updated.error;if(!updated.data)return json(req,{error:'Candidate record unavailable'},404);
    return json(req,{ok:true});
  }
  if(action==='qualification_save_evidence'){
    const applicationId=String(body?.application_id||'').trim();
    if(!applicationId)return json(req,{error:'Application required'},400);
    const a=await service.from('applications').select('id,job_id,source_details').eq('id',applicationId).eq('candidate_id',candidateId).eq('company_id',profile.company_id).maybeSingle();
    if(a.error)throw a.error;if(!a.data)return json(req,{error:'Application unavailable'},404);
    const assignment=await service.from('partner_candidate_pipeline').select('id').eq('partner_id',user.id).eq('company_id',profile.company_id).eq('candidate_id',candidateId).eq('job_id',a.data.job_id).limit(1);
    if(assignment.error)throw assignment.error;if(!assignment.data?.length)return json(req,{error:'Candidate not assigned to you for this vacancy'},403);
    const job=await service.from('jobs').select('qualification_verification_required,works_with_vulnerable_people').eq('id',a.data.job_id).eq('company_id',profile.company_id).maybeSingle();
    if(job.error)throw job.error;if(!job.data)return json(req,{error:'Vacancy unavailable'},404);
    if(job.data.works_with_vulnerable_people)return json(req,{error:'Additional reference and safeguarding verification requires management review'},409);
    const authority=clean(body?.authority,5000),willingness=clean(body?.willingness,5000),suitability=clean(body?.suitability,5000),qualification=clean(body?.qualification,5000);
    if(!authority||authority.length<20||!willingness||!suitability)return json(req,{error:'Record genuine consent (at least 20 characters), willingness and suitability evidence'},400);
    if(job.data.qualification_verification_required&&!qualification)return json(req,{error:'Qualification verification evidence required'},400);
    const source_details={...(a.data.source_details||{}),candidate_sharing_authorisation:authority,candidate_sharing_authorisation_recorded_at:new Date().toISOString(),candidate_sharing_authorisation_recorded_by:user.id};
    const stamp=new Date().toISOString();
    const updated=await service.from('applications').update({source_details,vacancy_particulars_provided_at:stamp,willingness_confirmed_at:stamp,willingness_evidence:willingness,suitability_checked_at:stamp,suitability_evidence:suitability,qualification_verified_at:qualification?stamp:null,qualification_verification_evidence:qualification}).eq('id',applicationId).eq('candidate_id',candidateId).eq('company_id',profile.company_id).select('id').maybeSingle();
    if(updated.error)throw updated.error;if(!updated.data)return json(req,{error:'Application unavailable'},404);
    return json(req,{ok:true});
  }
  if(action==='upsert_offer'){
    const jobId=String(body?.job_id||'').trim(),status=String(body?.status||'extended'),offerType=String(body?.offer_type||'verbal');
    const evidence=clean(body?.evidence,5000),notes=clean(body?.notes,5000),salary=body?.salary==null||body?.salary===''?null:Number(body.salary);
    const startDate=body?.proposed_start_date?String(body.proposed_start_date):null;
    if(!jobId)return json(req,{error:'Assigned vacancy is required'},400);
    if(!['extended','accepted','declined','withdrawn'].includes(status))return json(req,{error:'Invalid offer status'},400);
    if(!['verbal','written'].includes(offerType))return json(req,{error:'Invalid offer type'},400);
    if(!evidence||evidence.length<10)return json(req,{error:'Record evidence of the client offer and candidate response'},400);
    if(salary!=null&&(!Number.isFinite(salary)||salary<0))return json(req,{error:'Salary must be a valid positive amount'},400);
    const ar=await service.from('partner_assignments').select('id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('job_id',jobId).is('completed_at',null).limit(1);
    if(ar.error)throw ar.error;if(!ar.data?.length)return json(req,{error:'Assigned vacancy required'},403);
    const sr=await service.from('candidate_submissions').select('id').eq('company_id',profile.company_id).eq('candidate_id',candidateId).eq('job_id',jobId).not('status','in','("draft","withdrawn")').limit(1);
    if(sr.error)throw sr.error;if(!sr.data?.length)return json(req,{error:'A client submission must exist before an offer can be recorded'},409);
    const existing=await service.from('partner_candidate_offers').select('id,placement_review_status,placement_id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).eq('job_id',jobId).maybeSingle();
    if(existing.error)throw existing.error;if(existing.data?.placement_review_status==='completed')return json(req,{error:'This offer is linked to a confirmed placement and is locked'},409);
    const placementReview=status==='accepted'?'requested':'none';
    const or=await service.from('partner_candidate_offers').upsert({
      company_id:profile.company_id,partner_id:user.id,candidate_id:candidateId,job_id:jobId,status,offer_type:offerType,salary,
      currency:String(body?.currency||'GBP').slice(0,3).toUpperCase(),proposed_start_date:startDate,evidence,notes,
      placement_review_status:placementReview,updated_at:new Date().toISOString()
    },{onConflict:'company_id,partner_id,candidate_id,job_id'}).select('id').single();
    if(or.error)throw or.error;
    const er=await service.from('partner_communication_events').insert({company_id:profile.company_id,partner_id:user.id,candidate_id:candidateId,job_id:jobId,event_type:'note',channel:'internal',direction:'internal',subject:'Offer '+status,summary:(status==='accepted'?'Candidate accepted offer. Placement confirmation requested. ':'Offer status updated. ')+evidence,metadata:{workflow_kind:'offer',offer_id:or.data.id,status}});
    if(er.error)throw er.error;
    if(status==='accepted'){
      const openTask=await service.from('partner_tasks').select('id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('candidate_id',candidateId).eq('job_id',jobId).eq('title','Confirm placement and start details with Vorlen').in('status',['open','in_progress']).limit(1);
      if(openTask.error)throw openTask.error;
      if(!openTask.data?.length){
        const tr=await service.from('partner_tasks').insert({company_id:profile.company_id,partner_id:user.id,candidate_id:candidateId,job_id:jobId,title:'Confirm placement and start details with Vorlen',task_type:'follow_up',priority:'high',due_at:new Date(Date.now()+86400000).toISOString()});
        if(tr.error)throw tr.error;
      }
    }
    return json(req,{ok:true,id:or.data.id});
  }

  if(action==='log_event'){
    const jobId=body?.job_id?String(body.job_id):null;
    if(jobId){const r=await service.from('partner_assignments').select('id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('job_id',jobId).is('completed_at',null).limit(1);if(r.error)throw r.error;if(!r.data?.length)return json(req,{error:'Assigned vacancy required'},403)}
    const kind=String(body?.kind||'note');
    const map:Record<string,{event_type:string,channel:string,direction:string}>={call:{event_type:'call',channel:'phone',direction:'outbound'},email:{event_type:'email',channel:'email',direction:'outbound'},sms:{event_type:'sms',channel:'sms',direction:'outbound'},linkedin:{event_type:'linkedin',channel:'linkedin',direction:'outbound'},inbound:{event_type:'note',channel:'internal',direction:'inbound'},meeting:{event_type:'meeting',channel:'meeting',direction:'outbound'},interview:{event_type:'interview',channel:'meeting',direction:'internal'},offer:{event_type:'note',channel:'internal',direction:'internal'},withdrawal:{event_type:'note',channel:'internal',direction:'internal'},aftercare:{event_type:'note',channel:'internal',direction:'internal'},note:{event_type:'note',channel:'internal',direction:'internal'}};
    const cfg=map[kind],summary=clean(body?.summary);if(!cfg)return json(req,{error:'Invalid candidate activity type'},400);if(!summary)return json(req,{error:'Activity summary is required'},400);
    const subject=clean(body?.subject,500)||({offer:'Offer update',withdrawal:'Candidate withdrawal / availability update',aftercare:'Post-placement aftercare'} as Record<string,string>)[kind]||null;
    const r=await service.from('partner_communication_events').insert({company_id:profile.company_id,partner_id:user.id,candidate_id:candidateId,job_id:jobId,event_type:cfg.event_type,channel:cfg.channel,direction:cfg.direction,subject,summary,metadata:{workflow_kind:kind}}).select('id').single();
    if(r.error)throw r.error;return json(req,{ok:true,id:r.data.id});
  }

  if(action==='manage_interview'){
    const interviewId=String(body?.interview_id||'').trim(),operation=String(body?.operation||'');
    if(!interviewId||!['reschedule','cancel','complete','no_show','feedback'].includes(operation))return json(req,{error:'Valid interview action required'},400);
    const ir=await service.from('interviews').select('id,job_id,candidate_id,status,scheduled_at,recruiter_notes').eq('id',interviewId).eq('company_id',profile.company_id).eq('candidate_id',candidateId).maybeSingle();
    if(ir.error)throw ir.error;const i=ir.data;if(!i)return json(req,{error:'Interview not found'},404);
    const ar=await service.from('partner_assignments').select('id').eq('company_id',profile.company_id).eq('partner_id',user.id).eq('job_id',i.job_id).is('completed_at',null).limit(1);
    if(ar.error)throw ar.error;if(!ar.data?.length)return json(req,{error:'Assigned vacancy required'},403);
    if(['completed','complete','cancelled','no_show'].includes(i.status)&&!['reschedule','feedback'].includes(operation))return json(req,{error:'This interview is already closed'},409);
    const patch:any={updated_at:new Date().toISOString()};let summary='';
    if(operation==='feedback'){
      if(!['completed','complete'].includes(i.status))return json(req,{error:'Complete the interview before recording follow-up feedback'},409);
      const feedback=clean(body?.notes,5000);if(!feedback||feedback.length<10)return json(req,{error:'Record at least 10 characters of genuine interview feedback'},400);
      patch.client_notes=[i.client_notes,feedback].filter(Boolean).join('\n\n').slice(0,5000);summary='Interview feedback recorded.';
    }else if(operation==='reschedule'){
      const when=new Date(String(body?.scheduled_at||''));if(!Number.isFinite(when.getTime())||when.getTime()<=Date.now())return json(req,{error:'Choose a future interview time'},400);
      patch.scheduled_at=when.toISOString();patch.status='scheduled';const d=Number(body?.duration_minutes||45);if(d<15||d>240)return json(req,{error:'Interview duration must be between 15 and 240 minutes'},400);patch.duration_minutes=d;
      if(body?.meeting_url!==undefined)patch.meeting_url=clean(body.meeting_url,2000);summary='Interview rescheduled.';
    }else{
      if((operation==='complete'||operation==='no_show')&&new Date(i.scheduled_at).getTime()>Date.now()+15*60*1000)return json(req,{error:'A future interview cannot be marked complete or no-show yet'},409);
      patch.status=operation==='cancel'?'cancelled':operation==='complete'?'completed':operation;summary=operation==='cancel'?'Interview cancelled.':operation==='complete'?'Interview marked completed.':'Interview marked no-show.';
    }
    const note=clean(body?.notes,5000);if(note&&operation!=='feedback')patch.recruiter_notes=[i.recruiter_notes,note].filter(Boolean).join('\n\n').slice(0,5000);
    const ur=await service.from('interviews').update(patch).eq('id',i.id).eq('company_id',profile.company_id);if(ur.error)throw ur.error;
    const er=await service.from('partner_communication_events').insert({company_id:profile.company_id,partner_id:user.id,candidate_id:candidateId,job_id:i.job_id,event_type:'interview',channel:'meeting',direction:'internal',subject:'Interview '+operation,summary:note?summary+' '+note:summary,metadata:{interview_id:i.id,operation}});if(er.error)throw er.error;
    return json(req,{ok:true});
  }
  return json(req,{error:'Invalid action'},400);
 }catch(e){console.error('partner-candidate-workspace',e);return json(req,{error:e instanceof Error?e.message:'Candidate workspace operation failed'},500)}
});