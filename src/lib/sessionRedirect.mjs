export function safeWorkspaceRedirect(value){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u001f\u007f]/.test(value))return '';
 try{
  const u=new URL(value,'https://www.vorlen.co.uk');
  if(u.origin!=='https://www.vorlen.co.uk'||!/^\/(?:dashboard(?:\/.*)?|client(?:\/.*)?|oauth\/consent|terms\/accept)$/.test(u.pathname))return '';
  return u.pathname+u.search+u.hash;
 }catch{return ''}
}
