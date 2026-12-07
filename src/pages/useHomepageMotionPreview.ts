import {useEffect,type RefObject} from 'react';

/** Opt-in design preview. Default homepage never downloads the animation module. */
export function useHomepageMotionPreview(root:RefObject<HTMLDivElement|null>,enabled:boolean){
  useEffect(()=>{
    const element=root.current;
    if(!element||!enabled)return;
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    let disposed=false;
    let generation=0;
    let cleanup:(()=>void)|undefined;
    const configure=async()=>{
      const current=++generation;
      cleanup?.();cleanup=undefined;
      if(disposed)return;
      if(preference.matches){element.dataset.motionPreview='reduced';return}
      try{
        const [{gsap},{ScrollTrigger}]=await Promise.all([import('gsap'),import('gsap/ScrollTrigger')]);
        if(disposed||current!==generation||preference.matches)return;
        gsap.registerPlugin(ScrollTrigger);
        // All content is visible and interactive by default. No pre-hidden elements,
        // layout animation, scroll pinning, or animation of the search or navigation.
        const ctx=gsap.context(()=>{
          const select=(selector:string)=>Array.from(element.querySelectorAll<HTMLElement>(selector));
          const photo=select('.vh-hero-photo');
          if(photo.length&&window.scrollY<30)gsap.fromTo(photo,{scale:1.018},{scale:1,duration:.72,ease:'power2.out',clearProps:'transform'});
          const heading=select('.vh-hero-copy h1');
          if(heading.length&&window.scrollY<30)gsap.fromTo(heading,{y:5,opacity:.94},{y:0,opacity:1,duration:.38,ease:'power2.out',clearProps:'transform,opacity'});
          // Each item reveals once at its own viewport entry, including narrow screens.
          const reveal=(selector:string,offset=9,duration=.36)=>{
            select(selector).forEach(target=>{
              const rect=target.getBoundingClientRect();
              // Do not reanimate content already visible at initialization.
              if(rect.top<window.innerHeight&&rect.bottom>0)return;
              if(rect.bottom<=0)return;
              ScrollTrigger.create({trigger:target,start:'top 96%',once:true,onEnter:()=>{
                gsap.fromTo(target,{y:offset,opacity:.86},{y:0,opacity:1,duration,ease:'power2.out',clearProps:'transform,opacity',overwrite:'auto'});
              }});
            });
          };
          reveal('.vh-sector',8,.36);
          reveal('.vh-feature',7,.34);
          reveal('.vh-process-step .vh-step-body',8,.38);
          reveal('.vh-difference-copy',9,.42);
          reveal('.vh-cta-copy',7,.38);
        },element);
        cleanup=()=>ctx.revert();
        element.dataset.motionPreview='active';
      }catch{
        if(!disposed&&current===generation)element.dataset.motionPreview='unavailable';
      }
    };
    void configure();
    preference.addEventListener('change',configure);
    return()=>{disposed=true;++generation;preference.removeEventListener('change',configure);cleanup?.();delete element.dataset.motionPreview};
  },[root,enabled]);
}
