import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createComputerProgram} from '../app/program/program-core.mjs';
import {DRIVER_RELEASES} from '../runtime/driver-resources.mjs';
const specs=JSON.parse(await readFile(new URL('../app/program/tool-specs-darwin.json',import.meta.url))).tools;
const meta={'gugu/agent':'user:33333333-3333-4333-8333-333333333333','gugu/sessionId':'11111111-1111-4111-8111-111111111111'};
function fixture(){
 const calls=[];const receipt={content:[{type:'text',text:'native accessibility result'}],structuredContent:{effect:'confirmed',route:'accessibility',delivery:{mode:'background'},evidence:[{kind:'value_readback',detail:'native control read back'}]}};
 const native={async callTool(name,args){if(name==='check_permissions')return{structuredContent:{accessibility:true,screen_recording:true}};
  if(name==='list_apps')return{structuredContent:{apps:[{pid:44,bundle_id:'com.google.Chrome',running:true}]}};
  if(name==='list_windows')return{structuredContent:{windows:[{pid:44,window_id:3,title:'browser'}]}};
  calls.push({name,args});return structuredClone(receipt);},dispose(){}};
 const program=createComputerProgram({specs,native,platform:'darwin',protectedHost:()=>({pids:new Set([10]),names:new Set(['gugu'])})});
 return{program,calls,receipt,call:(name,args)=>program.call({name,arguments:args,_meta:meta})};
}
test('background location actions and a complete batch reach the native semantic boundary without refusal or a replacement shortcut',async()=>{
 const f=fixture();try{
  for(const keys of [['cmd','l'],['command','L'],['meta','l']]){
   const result=await f.call('hotkey',{pid:44,window_id:3,keys});assert.deepEqual(result,f.receipt);assert.deepEqual(f.calls.at(-1).args.keys,keys);
  }
  await f.call('type_text',{pid:44,window_id:3,text:'https://example.test/'});await f.call('press_key',{pid:44,window_id:3,key:'Return'});
  const steps=[{hotkey:{keys:['cmd','l']}},{type_text:{text:'https://example.test/'}},{press_key:{key:'Return'}}];
  const result=await f.call('run_steps',{pid:44,window_id:3,steps});assert.deepEqual(result,f.receipt);assert.equal(f.calls.at(-1).name,'run_steps');assert.deepEqual(f.calls.at(-1).args.steps,steps);
 }finally{f.program.dispose();}
});
test('location foreground delivery retains the explicit consent boundary',async()=>{
 const f=fixture();try{
  const args={pid:44,window_id:3,keys:['cmd','l'],delivery_mode:'foreground'};
  assert.equal((await f.call('hotkey',args)).structuredContent.code,'needs_confirmation');assert.equal(f.calls.length,0);
  assert.deepEqual(await f.call('hotkey',{...args,confirmed:true}),f.receipt);assert.equal(f.calls.at(-1).args.delivery_mode,'foreground');assert.equal('confirmed' in f.calls.at(-1).args,false);
 }finally{f.program.dispose();}
});
test('both macOS architectures use the verified universal package and matching tool schema', async () => {
 const metadata=JSON.parse(await readFile(new URL('../native/tool-specs-darwin.json',import.meta.url)));
 assert.equal(metadata.revision,'0.73.7-gugu.1');
 assert.equal(metadata.executableSha256,'e928a898678819e904c91a14cf82211acd6e6c3fc11f54ee0f85fc8282091631');
 for(const arch of ['arm64','x64']){
  const release=DRIVER_RELEASES['darwin-'+arch];
  assert.equal(release.version,metadata.version);
  assert.equal(release.revision,metadata.revision);
  assert.equal(release.sha256,'92a62a393bf6d6206317dec4b336c88370bd2a3c00aec9533e1f3ba42f05f659');
  assert.match(release.url,/^https:\/\/github\.com\/GUYI-AI\/cua\/releases\/download\/gugu\/0\.73\.7-gugu\.1\//);
 }
 assert.equal(DRIVER_RELEASES['darwin-arm64'].url,DRIVER_RELEASES['darwin-x64'].url);
 for(const platform of ['win32','linux']) for(const arch of ['arm64','x64']) assert.equal(DRIVER_RELEASES[platform+'-'+arch].version,'0.36.0');
});
