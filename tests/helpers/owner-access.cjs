// Since V3.55 the page stays locked until the access gate approves the session.
// Pass the real gate and save-time checks with a synthetic owner instead of bypassing them.
module.exports=page=>page.evaluate(async()=>{
 const user={id:'owner-synthetic',email:'owner@example.invalid'},rpc=sb.rpc.bind(sb);
 const answers={jk_document_access_state:{owner:true,status:'approved'},jk_business_can_manage:true};
 sb.rpc=(name,args)=>name in answers?Promise.resolve({data:answers[name],error:null}):rpc(name,args);
 sb.auth.getUser=async()=>({data:{user},error:null});
 const result=await jkStaffAccess.gate({user});
 if(result!=='owner')throw Error('owner gate failed: '+result);
});
