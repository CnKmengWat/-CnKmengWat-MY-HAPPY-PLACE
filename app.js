(() => {
const $=id=>document.getElementById(id);let client=null,user=null,mode='login',channel=null,notificationChannel=null,onlinePresenceChannel=null,activeConversationId=null,activeChatUserId=null,activeChatName='NANORA Chat';
const url=window.NAN_PARTY_SUPABASE_URL,key=window.NAN_PARTY_SUPABASE_ANON_KEY;let moderationChannel=null,banChannel=null;
if(url&&key&&!url.includes('YOUR_')&&!key.includes('YOUR_')&&window.supabase)client=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const demoRooms=[['🎙️','សួស្តីមិត្តថ្មី room NAN','អ្នកស្តាប់ 12'],['🌙','Late Night Talk','អ្នកស្តាប់ 8'],['🎵','Music & Chill','អ្នកស្តាប់ 24'],['💜','Friendship Zone','អ្នកស្តាប់ 6']];
function toast(t){let x=$('toast');if(!x){x=document.createElement('div');x.id='toast';x.className='toast';}if(x.parentElement!==document.body)document.body.appendChild(x);x.textContent=t;x.classList.add('show');clearTimeout(x._hideTimer);x._hideTimer=setTimeout(()=>x.classList.remove('show'),2300)}
function isInvalidRefreshToken(error){return /invalid refresh token|refresh token not found|refresh_token_not_found/i.test(String(error?.message||error||''))}
async function recoverInvalidRefreshToken(error){
 if(!isInvalidRefreshToken(error))return false;
 try{await client?.auth.signOut({scope:'local'})}catch(signOutError){console.warn('Local auth cleanup failed:',signOutError)}
 try{const projectRef=new URL(url).hostname.split('.')[0];localStorage.removeItem('sb-'+projectRef+'-auth-token')}catch(storageError){}
 user=null;stopOnlinePresence();updateProfile();page('auth');
 toast('Session ចាស់ផុតសុពលភាព។ សូម Login ម្តងទៀត 💜');
 return true;
}
const NAN_FCM_VAPID_KEY='BBAhDldy8ZZFWN6Uhug_282d9ZHu17PvU9o4HATKR-bSoiJEsiriAH4Cmi7_8KerkwCZoUPRV5Pgh225q4mvM5U';
async function registerFcmToken(){
 if(!client||!user||!window.firebase||!('serviceWorker'in navigator)||!('Notification'in window)||Notification.permission!=='granted')return;
 try{
  const app=window.firebase.apps?.length?window.firebase.app():window.firebase.initializeApp({
   apiKey:'AIzaSyAX8ciACNuzHIxeMm58NXQcnk89E0-dIlE',
   authDomain:'nan-party.firebaseapp.com',
   projectId:'nan-party',
   storageBucket:'nan-party.firebasestorage.app',
   messagingSenderId:'689089563799',
   appId:'1:689089563799:web:4af31b77ea4e14aeb5edd2',
   measurementId:'G-5KDR198M13'
  });
  const messaging=window.firebase.messaging(app);
  const registration=await navigator.serviceWorker.ready;
  const token=await messaging.getToken({vapidKey:NAN_FCM_VAPID_KEY,serviceWorkerRegistration:registration});
  if(!token)return;
  const {error}=await client.from('push_subscriptions').upsert({user_id:user.id,fcm_token:token,platform:'web',updated_at:new Date().toISOString()},{onConflict:'user_id,fcm_token'});
  if(error)throw error;
  console.log('NAN PARTY push token registered');
 }catch(error){console.warn('FCM token registration failed:',error);toast('ភ្ជាប់ Push Notification មិនទាន់បាន៖ '+(error.message||'សូមសាកម្ដងទៀត'))}
}
async function showBrowserNotification(title,body,tag){
 if(!('Notification'in window)||Notification.permission!=='granted'||!document.hidden)return;
 try{
  const options={body:String(body||''),icon:'./assets/nan-party-play-store-icon.svg',badge:'./assets/nan-party-play-store-icon.svg',tag:tag||'nan-party'};
  if('serviceWorker'in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification(title,options)}
  else new Notification(title,options);
 }catch(e){console.warn('Browser notification failed',e)}
}
function updateNotificationButton(){
 const button=$('settingsNotifications');if(!button)return;
 if(!('Notification'in window)){button.textContent='មិនគាំទ្រ';button.disabled=true;return}
 button.disabled=false;
 button.textContent=Notification.permission==='granted'?'បានបើក':Notification.permission==='denied'?'បើកក្នុង Browser':'បើក';
}
function startNotificationListener(){
 if(!client||!user)return;
 if(notificationChannel)client.removeChannel(notificationChannel);
 const notify=async(title,actorId,body,tag)=>{
  if(!actorId||actorId===user?.id)return;
  const {data}=await client.from('profiles').select('display_name').eq('id',actorId).maybeSingle();
  const sender=data?.display_name||'មិត្តភក្តិ';
  if(!$('notificationOverlay')?.classList.contains('hidden'))loadNotifications();
  else setNotificationBadge(Number($('notificationBadge')?.textContent||0)+1);
  if(String(tag||'').startsWith('nan-follow-'))toast('💜 '+sender+' បាន Add Friend មកអ្នក!');
  await showBrowserNotification(title,sender+': '+String(body||'').slice(0,120),tag);
 };
 notificationChannel=client.channel('nan-party-browser-notifications')

 .on('postgres_changes',{event:'INSERT',schema:'public',table:'user_follows',filter:'following_id=eq.'+user.id},payload=>{
  const row=payload.new;if(row)notify('មានសំណើ Add Friend ថ្មី · NANORA',row.follower_id,'បាន Add Friend មកអ្នក','nan-follow-'+row.follower_id);
 })
 .on('postgres_changes',{event:'INSERT',schema:'public',table:'post_comments'},async payload=>{
  const row=payload.new;if(!row||row.user_id===user?.id)return;
  const {data}=await client.from('posts').select('id').eq('id',row.post_id).eq('user_id',user.id).maybeSingle();
  if(data)notify('មាន Comment ថ្មី · NANORA',row.user_id,'បាន Comment៖ '+String(row.content||''),'nan-comment-'+row.post_id+'-'+row.user_id);
 })
 .on('postgres_changes',{event:'INSERT',schema:'public',table:'post_likes'},async payload=>{
  const row=payload.new;if(!row||row.user_id===user?.id)return;
  const {data}=await client.from('posts').select('id').eq('id',row.post_id).eq('user_id',user.id).maybeSingle();
  if(data)notify('មាន Like ថ្មី · NANORA',row.user_id,'បាន Like Post របស់អ្នក','nan-like-'+row.post_id+'-'+row.user_id);
 }).subscribe();
}
function page(id){document.body.classList.toggle('home-mode',id==='home');document.body.classList.toggle('partychat-mode',id==='partychat');document.body.classList.toggle('messages-mode',id==='messagesPage');document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===id));document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('selected',n.dataset.nav===id));if(id==='messagesPage')loadChats();if(id==='friendsPage')loadFriendSuggestions($('friendSearchInput')?.value.trim()||'');if(id==='discover')loadDatabaseFeed(document.querySelector('[data-discover-tab].selected')?.dataset.discoverTab||'For You','discoverFeed');if(id==='partychat')loadPartyRooms(document.querySelector('[data-feed-tab].selected')?.dataset.feedTab||'Following'); }
const menu=$('sideMenu');$('menuOpen')?.addEventListener('click',()=>menu?.classList.remove('hidden'));$('menuClose')?.addEventListener('click',()=>menu?.classList.add('hidden'));menu?.addEventListener('click',e=>{if(e.target===menu)menu.classList.add('hidden')});document.querySelectorAll('[data-menu-page]').forEach(b=>b.addEventListener('click',()=>{menu?.classList.add('hidden');page(b.dataset.menuPage)}));
document.querySelectorAll('.nav').forEach(n=>n.onclick=()=>{if(n.dataset.nav==='profile'&&!user){page('auth');return}page(n.dataset.nav)});
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{let p=b.dataset.page;if(p==='soul'||p==='voice'){page('rooms');toast('បន្ទប់សាកល្បង — មុខងារ Voice កំពុងរៀបចំ')}else if(document.getElementById(p))page(p);else page('rooms')});
$('startWorldwideMatch')?.addEventListener('click',()=>toast('មុខងារ Worldwide Match កំពុងរៀបចំ'));
async function loadFriendSuggestions(term=''){
 const box=$('friendResults');if(!box)return;
 if(!client||!user){box.innerHTML='<p class="hint">សូម Login ដើម្បីស្វែងរកមិត្តភក្តិ។</p>';return}
 box.innerHTML='<p class="hint">កំពុងស្វែងរក...</p>';
 let query=client.from('profiles').select('*').order('display_name',{ascending:true}).limit(100);
 if(term){const clean=term.trim();if(/^\d{8}$/.test(clean))query=query.eq('profile_id',clean);else query=query.eq('profile_id','__NO_MATCH__');}
 else {query=query.neq('id',user.id);}
 const {data,error}=await query;
 if(error){box.innerHTML='<p class="hint">ស្វែងរកមិនបាន៖ '+escapePostHtml(error.message)+'</p>';return}
 let people=data||[];
  const gender=$('friendFilterGender')?.value||'';
  const ageBand=$('friendFilterAge')?.value||'';
  const country=($('friendFilterCountry')?.value||'').trim().toLowerCase();
  people=people.filter(p=>{
   const g=String(p.gender||p.sex||'').toLowerCase();
   const age=Number(p.age||0);
   const c=String(p.country||'').toLowerCase();
   if(gender&&g&&g!==gender&&g!==(gender==='male'?'ប្រុស':gender==='female'?'ស្រី':'other'))return false;
   if(ageBand&&age){if(ageBand==='41+'&&age<41)return false;if(ageBand!=='41+'){const parts=ageBand.split('-').map(Number);if(age<parts[0]||age>parts[1])return false;}}
   if(country&&c&&!c.includes(country))return false;
   return true;
  });
 if(!people.length){box.innerHTML='<p class="hint">រកមិនឃើញមិត្តភក្តិទេ។</p>';return}
 const ids=people.map(p=>p.id);
 const follows=await client.from('user_follows').select('following_id').eq('follower_id',user.id).in('following_id',ids);
 if(follows.error){box.innerHTML='<p class="hint">មិនអាចទាញបញ្ជី Follow៖ '+escapePostHtml(follows.error.message)+'</p>';return}
 const followed=new Set((follows.data||[]).map(x=>x.following_id));
 box.innerHTML=people.map(p=>{
  const name=p.display_name||'NAN Friend';
  const avatar=p.avatar_url?'<img src="'+escapePostHtml(p.avatar_url)+'" alt="">':escapePostHtml(name.slice(0,1).toUpperCase());
  return '<article class="friend-result" data-view-profile="'+escapePostHtml(p.id)+'" role="button" tabindex="0" aria-label="មើល Profile '+escapePostHtml(name)+'"><div class="friend-result-avatar">'+avatar+'</div><div class="friend-result-name"><b>'+escapePostHtml(name)+'</b><small>ID: '+escapePostHtml(p.profile_id||'—')+'</small></div><button type="button" class="post-follow" data-follow-user="'+escapePostHtml(p.id)+'">'+(followed.has(p.id)?'Following':'＋ Add Friend')+'</button></article>';
 }).join('');
}
if($('friendSearchForm'))$('friendSearchForm').onsubmit=async e=>{e.preventDefault();await loadFriendSuggestions($('friendSearchInput').value.trim())};
$('friendResults').addEventListener('click',async e=>{
 const button=e.target.closest('[data-follow-user]');if(button){await handleFeedAction(e);await loadFriendSuggestions($('friendSearchInput').value.trim());return;}
 const card=e.target.closest('[data-view-profile]');if(card)await openCommunityProfile(card.dataset.viewProfile);
});
$('friendResults').addEventListener('keydown',async e=>{if((e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){const card=e.target.closest('[data-view-profile]');if(card){e.preventDefault();await openCommunityProfile(card.dataset.viewProfile);}}});
async function openCommunityProfile(profileUserId){
 const {data:p,error}=await client.from('profiles').select('*').eq('id',profileUserId).maybeSingle();
 if(error||!p){toast('មិនអាចបើក Profile បានទេ');return;}
 let overlay=document.getElementById('communityProfileOverlay');
 if(!overlay){overlay=document.createElement('div');overlay.id='communityProfileOverlay';overlay.className='community-profile-sheet-overlay';overlay.style.cssText='position:fixed;inset:0;z-index:100100;display:flex;align-items:flex-end;justify-content:center;padding:12px 0 0;background:rgba(8,5,16,.72);backdrop-filter:blur(5px);color:#e8bd4e;';overlay.addEventListener('click',event=>{if(event.target===overlay)overlay.remove()});document.body.appendChild(overlay);}else{overlay.className='community-profile-sheet-overlay';overlay.style.zIndex='100100';overlay.hidden=false;}
 const name=escapePostHtml(p.display_name||'NAN Friend');
 const avatar=p.avatar_url?'<img src="'+escapePostHtml(p.avatar_url)+'" alt="Profile">':escapePostHtml((p.display_name||'N').slice(0,1).toUpperCase());
 const cover=String(p.cover_url||p.profile_background_url||p.background_url||(profileUserId===user?.id?user?.user_metadata?.cover_url:'')||'').trim();
 const [followingCount,followersCount,existingResult]=await Promise.all([
  client.from('user_follows').select('following_id',{count:'exact',head:true}).eq('follower_id',profileUserId),
  client.from('user_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',profileUserId),
  user?client.from('user_follows').select('following_id').eq('follower_id',user.id).eq('following_id',profileUserId).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 let isFollowing=!!existingResult.data;
 const profileId=String(p.profile_id||'—');
 const bioText=escapePostHtml(p.bio||'✨ Make friends • Share moments • Be happy');
 let selfRole='member',targetRole='member',canManageRoom=false,targetBanned=false;
 if(currentVoiceRoomId&&user&&liveRoom){const {data:roleRows}=await client.rpc('nan_room_member_roles',{target_room_id:currentVoiceRoomId,member_ids:[user.id,profileUserId]});(roleRows||[]).forEach(row=>{if(row.user_id===user.id)selfRole=row.role;if(row.user_id===profileUserId)targetRole=row.role});const {data:banned}=await client.rpc('nan_room_is_banned',{target_room_id:currentVoiceRoomId,target_user_id:profileUserId});targetBanned=!!banned;canManageRoom=(selfRole==='owner'||selfRole==='admin')&&profileUserId!==user.id&&targetRole!=='owner'&&(selfRole==='owner'||targetRole!=='admin');}
 const profileRoleBadge=targetRole==='owner'?'<span class="community-profile-admin-badge owner">👑 OWNER</span>':targetRole==='admin'?'<span class="community-profile-admin-badge">🛡️ ADMIN</span>':'';
 const moderationAction=canManageRoom?'<div class="community-profile-moderation" id="communityProfileModeration"><div class="community-profile-role-label"><span>ការគ្រប់គ្រងសមាជិក</span><small>'+(targetRole==='admin'?'🛡️ ADMIN':'💜 MEMBER')+'</small></div><div class="community-profile-moderation-grid"><button type="button" data-room-action="mute"><span>🔇</span><b>Mute Mic</b><small>បិទមីក្រូហ្វូន</small></button><button type="button" data-room-action="unmute"><span>🎤</span><b>Unmute Mic</b><small>អនុញ្ញាត Mic</small></button>'+(targetBanned?'<button type="button" data-room-action="unban"><span>♻️</span><b>Unban</b><small>អនុញ្ញាតឱ្យចូលវិញ</small></button>':'')+'</div>'+(selfRole==='owner'?'<div class="community-profile-admin-tools">'+(targetRole==='admin'?'<button type="button" data-room-action="remove_admin">ដកសិទ្ធិ Admin</button>':'<button type="button" data-room-action="promote_admin">🛡️ តែងតាំងជា Admin</button>')+'</div>':'')+'</div>':'';
 const postCountResult=await client.from('posts').select('id',{count:'exact',head:true}).eq('user_id',profileUserId);
 const postCount=postCountResult.count||0;
 const profileRoomsResult=await client.from('rooms').select('id,title,topic,room_type,room_code,host_id,created_at').eq('room_type','Public').order('created_at',{ascending:false}).limit(60);
 let profileRooms=[];
 if(!profileRoomsResult.error&&profileRoomsResult.data?.length){
  const checks=await Promise.all(profileRoomsResult.data.map(async room=>{
   if(String(room.host_id)===String(profileUserId))return {room,visible:true};
   const {data:roles,error:rolesError}=await client.rpc('nan_room_member_roles',{target_room_id:room.id,member_ids:[profileUserId]});
   return {room,visible:!rolesError&&(roles||[]).some(row=>String(row.user_id)===String(profileUserId)&&(row.role==='admin'||row.role==='owner'))};
  }));
  profileRooms=checks.filter(x=>x.visible).map(x=>x.room);
 }
 const profileRoomsHtml='<section class="community-profile-voice-party"><div class="community-profile-voice-heading"><span>🎙️</span><div><b>Voice Party</b><small>បន្ទប់ដែលគណនីនេះជា Owner ឬ Admin</small></div><strong>'+profileRooms.length+'</strong></div>'+(profileRooms.length?'<div class="community-profile-voice-list">'+profileRooms.map(room=>'<button type="button" class="community-profile-voice-card" data-profile-join-room="'+escapePostHtml(room.id)+'" data-profile-room-title="'+escapePostHtml(room.title||'NANORA Voice')+'" data-profile-room-code="'+escapePostHtml(room.room_code||'')+'"><span class="community-profile-voice-icon">🎙️</span><span class="community-profile-voice-info"><b>'+escapePostHtml(room.title||'NANORA Voice')+'</b><small>'+escapePostHtml(room.topic||'NANORA')+' · Public</small></span><span class="community-profile-voice-enter">ចូល ›</span></button>').join('')+'</div>':'<p class="community-profile-voice-empty">មិនទាន់មាន Voice Party ដែលគណនីនេះជា Owner ឬ Admin ទេ។</p>')+'</section>';
 overlay.innerHTML='<section class="page lit-profile community-public-profile community-profile-sheet" style="display:block;width:100%;max-width:600px;max-height:88dvh;min-height:0;margin:0 auto;padding:0 16px 28px;overflow-y:auto;border-radius:26px 26px 0 0;"><div class="community-profile-top"><button id="communityProfileBack" type="button" aria-label="ត្រឡប់">‹</button><b>NANORA 💜</b><button id="communityProfileMore" type="button" aria-label="More">•••</button></div><div class="community-profile-cover '+(cover?'has-cover':'')+'" style="'+(cover?'background-image:url(&quot;'+escapePostHtml(cover)+'&quot;);':'')+'"></div><div class="community-profile-main"><div class="community-profile-account-heading"><div class="profile-avatar">'+avatar+'</div><div class="lit-profile-identity"><h1>'+name+' <span class="community-profile-heart">💜</span>'+profileRoleBadge+'</h1><div class="profile-id-row"><small>ID: <span>'+escapePostHtml(profileId)+'</span></small><button id="communityProfileCopy" type="button" aria-label="Copy Profile ID" title="Copy Profile ID">📋</button></div><p>'+bioText+'</p><span class="profile-member-badge">💜 NANORA MEMBER</span></div></div><div class="community-profile-actions"><button id="communityProfileFollow" type="button">'+(isFollowing?'Following':'＋ Follow')+'</button><button id="communityProfileMessage" type="button">💬 Message</button></div>'+moderationAction+'<div class="stats lit-profile-stats"><div><b id="communityFollowingCount">'+(followingCount.count||0)+'</b><small>Following</small></div><div><b id="communityFollowersCount">'+(followersCount.count||0)+'</b><small>Followers</small></div><div><b>'+postCount+'</b><small>Moments</small></div></div>'+profileRoomsHtml+'<div class="community-profile-tabs" role="tablist"><button class="selected" data-community-tab="moments" type="button">Moments</button><button data-community-tab="about" type="button">About</button><button data-community-tab="friends" type="button">Friends</button><button data-community-tab="gift" type="button">Gift</button></div><div id="communityProfilePosts" class="feed-list profile-posts"><div class="lit-empty-post">📷<b>កំពុងទាញ Moments...</b></div></div><div id="communityProfileAbout" class="community-profile-about" hidden><h3>About Me</h3><p>'+bioText+'</p><div>Profile ID: '+escapePostHtml(profileId)+'</div></div><div id="communityProfileFriends" class="community-profile-about" hidden><h3>Friends</h3><p>Followers: '+(followersCount.count||0)+' · Following: '+(followingCount.count||0)+'</p></div><div id="communityProfileGift" class="community-profile-about" hidden><h3>Gift 🎁</h3><p>មុខងារ Gift កំពុងរៀបចំ។</p></div></div></section>';
 const profileDialog=({title,message,initial='',placeholder='',input=false,confirmText='បន្ត',danger=false})=>new Promise(resolve=>{
  const wrap=document.createElement('div');wrap.className='community-profile-dialog-backdrop';
  wrap.innerHTML='<section class="community-profile-dialog" role="dialog" aria-modal="true"><div class="community-profile-dialog-mark">'+(danger?'⚠️':'💜')+'</div><h3>'+escapePostHtml(title)+'</h3><p>'+escapePostHtml(message)+'</p>'+(input?'<textarea maxlength="500" placeholder="'+escapePostHtml(placeholder)+'">'+escapePostHtml(initial)+'</textarea>':'')+'<div class="community-profile-dialog-actions"><button type="button" data-dialog-cancel>បោះបង់</button><button type="button" class="'+(danger?'danger':'primary')+'" data-dialog-ok>'+escapePostHtml(confirmText)+'</button></div></section>';
  overlay.appendChild(wrap);
  const field=wrap.querySelector('textarea');if(field){field.focus();field.setSelectionRange(field.value.length,field.value.length);}
  const finish=value=>{wrap.remove();resolve(value);};
  wrap.querySelector('[data-dialog-cancel]').onclick=()=>finish(null);
  wrap.querySelector('[data-dialog-ok]').onclick=()=>finish(input?(field.value||'').trim():true);
  wrap.addEventListener('click',e=>{if(e.target===wrap)finish(null)});
 });
 const communityCover=overlay.querySelector('.community-profile-cover');if(communityCover){communityCover.classList.toggle('has-cover',!!cover);const coverImage=communityCover.querySelector('.community-profile-cover-image');if(coverImage){coverImage.onerror=()=>{coverImage.remove();communityCover.classList.remove('has-cover');};}}
 overlay.querySelector('#communityProfileBack').onclick=()=>overlay.remove();
 overlay.querySelector('#communityProfileCopy').onclick=async()=>{try{await navigator.clipboard.writeText(profileId);toast('បាន Copy Profile ID');}catch(e){const field=document.createElement('textarea');field.value=profileId;document.body.appendChild(field);field.select();document.execCommand('copy');field.remove();toast('បាន Copy Profile ID');}};
 overlay.querySelector('#communityProfileMore').onclick=()=>{
  let sheet=overlay.querySelector('#communityProfileActionSheet');
  if(sheet){sheet.remove();return;}
  sheet=document.createElement('div');sheet.id='communityProfileActionSheet';sheet.className='community-profile-action-sheet';
  sheet.innerHTML='<div class="community-profile-action-grip"></div><button type="button" data-profile-menu="share"><span>↗</span><b>Share Contact</b></button><button type="button" data-profile-menu="alias"><span>✎</span><b>Edit Alias</b></button><button type="button" data-profile-menu="unfollow"><span>♡̸</span><b>Unfollow</b></button><button type="button" data-profile-menu="remove-follower"><span>♡</span><b>Remove Follower</b></button><button type="button" data-profile-menu="block"><span>⊘</span><b>Block</b></button><button type="button" data-profile-menu="report"><span>⚠</span><b>Report</b></button><button type="button" class="community-profile-action-cancel" data-profile-menu="cancel">Cancel</button>';
  overlay.appendChild(sheet);
  sheet.addEventListener('click',async event=>{
   const action=event.target.closest('[data-profile-menu]')?.dataset.profileMenu;if(!action)return;
   if(action==='cancel'){sheet.remove();return;}
   if(!user){sheet.remove();overlay.remove();page('auth');toast('សូម Login មុនប្រើមុខងារនេះ');return;}
   if(profileUserId===user.id){toast('មិនអាចប្រើមុខងារនេះលើ Profile ខ្លួនឯងបានទេ');return;}
   const targetName=p.display_name||'NAN Friend';
   if(action==='share'){
    const shareUrl=location.origin+location.pathname+'?profile='+encodeURIComponent(profileId);
    try{if(navigator.share)await navigator.share({title:'NAN PARTY · '+targetName,text:'មើល Profile របស់ '+targetName+' នៅ NAN PARTY',url:shareUrl});else{await navigator.clipboard.writeText(shareUrl);toast('បាន Copy Link Profile');}}catch(err){if(err?.name!=='AbortError')toast('Share មិនបាន');}
    sheet.remove();return;
   }
   if(action==='alias'){
    const key='nan_party_chat_aliases_'+user.id;let names={};try{names=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch(e){}
    const next=await profileDialog({title:'កែឈ្មោះហៅក្រៅ',message:'ដាក់ឈ្មោះដែលអ្នកចង់ឃើញសម្រាប់ '+targetName,initial:names[String(profileUserId)]||targetName,placeholder:'ឈ្មោះហៅក្រៅ',input:true,confirmText:'រក្សាទុក'});
    if(next===null)return;const alias=next.trim().slice(0,40);if(!alias){toast('សូមបញ្ចូលឈ្មោះ');return;}
    names[String(profileUserId)]=alias;localStorage.setItem(key,JSON.stringify(names));toast('បានប្ដូរឈ្មោះហៅក្រៅហើយ');sheet.remove();return;
   }
   if(action==='unfollow'){
    const {error}=await client.from('user_follows').delete().eq('follower_id',user.id).eq('following_id',profileUserId);
    if(error){toast('Unfollow មិនបាន៖ '+error.message);return;}
    isFollowing=false;const follow=overlay.querySelector('#communityProfileFollow');if(follow)follow.textContent='＋ Follow';
    const count=overlay.querySelector('#communityFollowersCount');if(count)count.textContent=Math.max(0,Number(count.textContent)-1);
    toast('បាន Unfollow ហើយ');sheet.remove();return;
   }
   if(action==='remove-follower'){
    if(!await profileDialog({title:'ដកអ្នកតាមដាន',message:'តើអ្នកចង់ដក '+targetName+' ចេញពី Followers មែនទេ?',confirmText:'ដកចេញ',danger:true}))return;
    const {error}=await client.from('user_follows').delete().eq('follower_id',profileUserId).eq('following_id',user.id);
    if(error){toast('Remove Follower មិនបាន៖ '+error.message);return;}
    toast('បាន Remove Follower ហើយ');sheet.remove();return;
   }
   if(action==='block'){
    const {data:existing,error:readError}=await client.from('user_blocks').select('blocked_id').eq('blocker_id',user.id).eq('blocked_id',profileUserId).maybeSingle();
    if(readError){toast('មិនអាចពិនិត្យ Block បាន៖ '+readError.message);return;}
    if(existing){
     if(!await profileDialog({title:'Unblock គណនី',message:'អ្នកបាន Block គណនីនេះរួចហើយ។ តើចង់ដោះ Block វិញមែនទេ?',confirmText:'Unblock'}))return;
     const {error}=await client.from('user_blocks').delete().eq('blocker_id',user.id).eq('blocked_id',profileUserId);
     if(error){toast('Unblock មិនបាន៖ '+error.message);return;}
     toast('បាន Unblock ហើយ');
    }else{
     if(!await profileDialog({title:'Block គណនីនេះ?',message:'បន្ទាប់ពី Block អ្នកទាំងពីរនឹងមិនអាចផ្ញើសារឯកជនឱ្យគ្នាបានទេ។',confirmText:'Block',danger:true}))return;
     const {error}=await client.from('user_blocks').insert({blocker_id:user.id,blocked_id:profileUserId});
     if(error){toast('Block មិនបាន៖ '+error.message);return;}
     toast('បាន Block គណនីនេះហើយ');
    }
    sheet.remove();return;
   }
   if(action==='report'){
    const reasons=['Dislike Without Reason','Sexual Harassment','Illegal Activity','Scamming','Bullying','Underage (<18)','Other'];
    const wrap=document.createElement('div');wrap.className='community-profile-dialog-backdrop nan-report-backdrop';
    wrap.innerHTML='<section class="community-profile-dialog nan-report-dialog" role="dialog" aria-modal="true"><div class="nan-report-head"><div class="community-profile-dialog-mark">⚠️</div><h3>រាយការណ៍</h3><p>ជ្រើសរើសមូលហេតុ និងផ្តល់ព័ត៌មានបន្ថែម ប្រសិនបើមាន</p></div><label class="nan-report-label" for="nanReportTargetId">ID គណនីដែលចង់ Report</label><div class="nan-report-target-id"><input id="nanReportTargetId" type="text" value="" placeholder="បញ្ចូល ID គណនី" autocomplete="off" /></div><label class="nan-report-label">មូលហេតុ Report</label><div class="nan-report-reason-list" id="nanReportReasonList" role="radiogroup" aria-label="មូលហេតុ Report"><button type="button" class="nan-report-reason-option is-selected" role="radio" aria-checked="true" data-reason-index="0"><span class="nan-report-reason-icon">💬</span><span class="nan-report-reason-copy"><b>មិនចូលចិត្ត (គ្មានមូលហេតុ)</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="1"><span class="nan-report-reason-icon">🚫</span><span class="nan-report-reason-copy"><b>ការបៀតបៀនផ្លូវភេទ</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="2"><span class="nan-report-reason-icon">⚖️</span><span class="nan-report-reason-copy"><b>សកម្មភាពខុសច្បាប់</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="3"><span class="nan-report-reason-icon">💸</span><span class="nan-report-reason-copy"><b>ការបោកប្រាស់</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="4"><span class="nan-report-reason-icon">🛑</span><span class="nan-report-reason-copy"><b>ការធ្វើបាប ឬគំរាមកំហែង</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="5"><span class="nan-report-reason-icon">🔞</span><span class="nan-report-reason-copy"><b>អាយុក្រោម ១៨ ឆ្នាំ</b></span><span class="nan-report-radio"></span></button><button type="button" class="nan-report-reason-option" role="radio" aria-checked="false" data-reason-index="6"><span class="nan-report-reason-icon">✏️</span><span class="nan-report-reason-copy"><b>មូលហេតុផ្សេងៗ</b></span><span class="nan-report-radio"></span></button></div><select id="nanReportReason" class="nan-report-reason-value" aria-hidden="true" tabindex="-1">'+reasons.map((x,i)=>'<option value="'+escapePostHtml(x)+'" '+(i===0?'selected':'')+' >'+escapePostHtml(x)+'</option>').join('')+'</select><div class="nan-report-description-head"><label class="nan-report-label" for="nanReportDescription">Please briefly describe your report</label><span id="nanReportCount">0/200</span></div><textarea id="nanReportDescription" maxlength="200" placeholder="សរសេរព័ត៌មានលម្អិតខ្លីៗ..."></textarea><label class="nan-report-label">Picture/Video Evidence</label><p class="nan-report-hint">Provide more evidence to accelerate report processing</p><input id="nanReportFile" type="file" accept="image/*,video/*" hidden><button type="button" class="nan-report-upload" id="nanReportChoose"><span>＋</span><b>បន្ថែមរូបភាព / វីដេអូ</b></button><div id="nanReportFileName" class="nan-report-file-name">មិនទាន់មានឯកសារភ្ជាប់</div><div class="community-profile-dialog-actions"><button type="button" data-report-cancel>Cancel</button><button type="button" class="danger" data-report-submit>Submit</button></div></section>';
    overlay.appendChild(wrap);
    const targetIdField=wrap.querySelector('#nanReportTargetId'),reasonField=wrap.querySelector('#nanReportReason'),descField=wrap.querySelector('#nanReportDescription'),fileField=wrap.querySelector('#nanReportFile'),count=wrap.querySelector('#nanReportCount'),fileName=wrap.querySelector('#nanReportFileName'),submit=wrap.querySelector('[data-report-submit]');
    let pickedFile=null;
     wrap.querySelectorAll('.nan-report-reason-option').forEach(option=>option.addEventListener('click',()=>{const selectedIndex=Number(option.dataset.reasonIndex);reasonField.value=reasons[selectedIndex];wrap.querySelectorAll('.nan-report-reason-option').forEach(item=>{const selected=item===option;item.classList.toggle('is-selected',selected);item.setAttribute('aria-checked',selected?'true':'false');});}));
    descField.addEventListener('input',()=>count.textContent=descField.value.length+'/200');
    wrap.querySelector('#nanReportChoose').onclick=()=>fileField.click();
    fileField.onchange=()=>{pickedFile=fileField.files?.[0]||null;if(pickedFile){if(!pickedFile.type.startsWith('image/')&&!pickedFile.type.startsWith('video/')){pickedFile=null;fileField.value='';fileName.textContent='ប្រភេទឯកសារមិនត្រឹមត្រូវ';return;}if(pickedFile.size>15*1024*1024){pickedFile=null;fileField.value='';fileName.textContent='ឯកសារត្រូវតូចជាង 15MB';return;}fileName.textContent='✓ '+pickedFile.name;}else fileName.textContent='មិនទាន់មានឯកសារភ្ជាប់';};
    const closeReport=()=>wrap.remove();
    wrap.querySelector('[data-report-cancel]').onclick=closeReport;
    wrap.addEventListener('click',e=>{if(e.target===wrap)closeReport()});
    submit.onclick=async()=>{
     if(!client||!user){toast('សូម Login មុនផ្ញើ Report');return;}
     submit.disabled=true;submit.textContent='Submitting...';
     try{
      let evidenceUrl='';
      if(pickedFile){
       const ext=(pickedFile.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'')||'bin';
       const path=user.id+'/reports/'+Date.now()+'.'+ext;
       const {error:uploadError}=await client.storage.from('post-media').upload(path,pickedFile,{upsert:false,contentType:pickedFile.type});
       if(uploadError)throw new Error('Upload Evidence មិនបាន៖ '+uploadError.message);
       evidenceUrl=client.storage.from('post-media').getPublicUrl(path).data.publicUrl;
      }
      const details='['+reasonField.value+']'+(descField.value.trim()?'\nDescription: '+descField.value.trim():'')+(evidenceUrl?'\nEvidence: '+evidenceUrl:'');
      const {error}=await client.from('user_reports').insert({reporter_id:user.id,reported_id:reportedAccountId,reason:details});
      if(error)throw error;
      toast('បានផ្ញើ Report ទៅក្រុមការងារ NAN PARTY ហើយ');closeReport();sheet.remove();
     }catch(error){toast('Report មិនបាន៖ '+(error.message||String(error)));submit.disabled=false;submit.textContent='Submit';}
    };
    return;
   }
  });
 };
 const moderationBox=overlay.querySelector('#communityProfileModeration');
 if(moderationBox)moderationBox.querySelectorAll('[data-room-action]').forEach(button=>button.onclick=async()=>{
  const action=button.dataset.roomAction;const labels={kick:'Kick សមាជិកនេះចេញពី Room?',ban:'Ban សមាជិកនេះពី Room?',promote_admin:'តែងតាំងសមាជិកនេះជា Admin?',remove_admin:'ដកសិទ្ធិ Admin របស់សមាជិកនេះ?',unban:'Unban សមាជិកនេះ?'};
  if(!client||!user||!currentVoiceRoomId){toast('សូមចូលក្នុង Voice Room មុនគ្រប់គ្រងសមាជិក');return;}
  if(labels[action]&&!await nanAppDialog({title:'បញ្ជាក់សកម្មភាព',message:labels[action],confirmText:'បញ្ជាក់',danger:true}))return;
  button.disabled=true;
  try{
   const {data,error}=await client.rpc('nan_room_moderate_member',{target_room_id:currentVoiceRoomId,target_user_id:profileUserId,moderation_action:action});
   if(error)throw error;
   if(data===false)throw new Error('សកម្មភាពមិនត្រូវបានអនុវត្ត');
   toast(({kick:'បាន Kick សមាជិកចេញពី Room',mute:'បាន Mute Mic',unmute:'បាន Unmute Mic',ban:'បាន Ban សមាជិក',unban:'បាន Unban សមាជិក',promote_admin:'បានតែងតាំងជា Admin',remove_admin:'បានដកសិទ្ធិ Admin'})[action]||'បានធ្វើបច្ចុប្បន្នភាព');
   if(['kick','ban','promote_admin','remove_admin','unban'].includes(action)){if(action==='promote_admin'||action==='remove_admin')voiceBroadcast({type:'roles_refresh'});overlay.remove();voiceRoleCache={};await updateVoicePeople();}else button.disabled=false;
  }catch(error){button.disabled=false;toast('ធ្វើសកម្មភាពមិនបាន៖ '+(error?.message||String(error)));}
 });
 overlay.querySelector('#communityProfileMessage').addEventListener('click',async event=>{
  event.preventDefault();
  event.stopPropagation();
  if(!user){overlay.remove();page('auth');toast('សូម Login មុនប្រើ Chat');return;}
  if(profileUserId===user.id){toast('នេះជា Profile របស់អ្នកផ្ទាល់');return;}
  const targetName=p.display_name||'NAN Friend';
  overlay.remove();
  await openDirectConversation(profileUserId,targetName);
});
 overlay.querySelectorAll('[data-profile-join-room]').forEach(button=>button.onclick=async()=>{
  const roomId=button.dataset.profileJoinRoom,roomTitle=button.dataset.profileRoomTitle||'NANORA Voice',roomCode=button.dataset.profileRoomCode||'';
  overlay.remove();await joinVoiceRoom(roomId,roomTitle,roomCode);
 });
 overlay.querySelectorAll('[data-community-tab]').forEach(tab=>tab.onclick=()=>{
  overlay.querySelectorAll('[data-community-tab]').forEach(x=>x.classList.toggle('selected',x===tab));
  const key=tab.dataset.communityTab;
  overlay.querySelector('#communityProfilePosts').hidden=key!=='moments';
  overlay.querySelector('#communityProfileAbout').hidden=key!=='about';
  overlay.querySelector('#communityProfileFriends').hidden=key!=='friends';
  overlay.querySelector('#communityProfileGift').hidden=key!=='gift';
 });
 const followBtn=overlay.querySelector('#communityProfileFollow');
 followBtn.onclick=async()=>{
  if(!user){page('auth');return;}
  followBtn.disabled=true;
  if(isFollowing){
   const {error:delError}=await client.from('user_follows').delete().eq('follower_id',user.id).eq('following_id',profileUserId);
   if(delError)toast('មិនអាច Unfollow បានទេ');
   else{isFollowing=false;followBtn.textContent='＋ Add Friend';overlay.querySelector('#communityFollowersCount').textContent=Math.max(0,Number(overlay.querySelector('#communityFollowersCount').textContent)-1);}
  }else{
   const {error:addError}=await client.from('user_follows').insert({follower_id:user.id,following_id:profileUserId});
   if(addError)toast('Add Friend មិនបាន៖ '+addError.message);
   else{isFollowing=true;followBtn.textContent='Following';overlay.querySelector('#communityFollowersCount').textContent=Number(overlay.querySelector('#communityFollowersCount').textContent)+1;}
  }
  followBtn.disabled=false;
 };
 await loadDatabaseFeed('Recent','communityProfilePosts',profileUserId);
}
function onlinePresenceEntries(){if(!onlinePresenceChannel)return [];const state=onlinePresenceChannel.presenceState()||{};return Object.values(state).flat().filter(entry=>entry?.user_id&&String(entry.user_id)!==String(user?.id))}
function onlinePresenceMap(){const map=new Map();onlinePresenceEntries().forEach(entry=>{const id=String(entry.user_id);const old=map.get(id);const nextTime=Date.parse(entry.online_at||'')||0;const oldTime=Date.parse(old?.online_at||'')||0;if(!old||nextTime>=oldTime)map.set(id,entry)});return map}
function onlinePresenceIds(){return new Set(onlinePresenceEntries().map(entry=>String(entry.user_id)))}
function updateChatPeerPresenceStatus(){const status=$('chatPeerStatus');if(!status||!activeChatUserId)return;const isOnline=onlinePresenceIds().has(String(activeChatUserId));status.textContent=isOnline?'Online':'Offline';status.classList.toggle('is-online',isOnline);status.classList.toggle('is-offline',!isOnline)}
async function trackOnlineRoom(roomId=currentVoiceRoomId,title=$('voiceRoomTitle')?.textContent||'',roomCode=currentVoiceDisplayId||''){if(!onlinePresenceChannel||!user)return;let ownerName='';if(roomId&&currentVoiceHostId){const {data}=await client.from('profiles').select('display_name').eq('id',currentVoiceHostId).maybeSingle();ownerName=data?.display_name||''}const payload={user_id:user.id,online_at:new Date().toISOString(),room_id:roomId?String(roomId):null,room_title:roomId?String(title||'NANORA Voice'):'',room_code:roomId?String(roomCode||''):'',room_owner_id:roomId?String(currentVoiceHostId||''):'',room_owner_name:roomId?String(ownerName||''):'',};const {error}=await onlinePresenceChannel.track(payload);if(error)console.warn('Online room presence update failed:',error)}
async function loadOnlineFriends(){
 const box=$('people');if(!box)return;
 if(!client){$('onlineFriendsCount')&&($('onlineFriendsCount').textContent='0 Online');box.innerHTML='<p class="hint">មិនអាចភ្ជាប់ Database បានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយសាកម្ដងទៀត។</p>';return}
 // Recover the authenticated account from Supabase when the page renders before auth state is restored.
 if(!user){
  box.innerHTML='<p class="hint">កំពុងពិនិត្យគណនី...</p>';
  try{
   const {data:sessionData,error:sessionError}=await client.auth.getSession();
   if(sessionError)throw sessionError;
   if(sessionData?.session?.user){
    user=sessionData.session.user;
    updateProfile();
    startNotificationListener();
    startBanListener();
    startOnlinePresence();
   }
  }catch(sessionError){console.warn('Online friends session recovery failed:',sessionError)}
 }
 if(!user){$('onlineFriendsCount')&&($('onlineFriendsCount').textContent='0 Online');box.innerHTML='<p class="hint">សូម Login ដើម្បីមើលមិត្តភក្តិ Online។</p>';return}
 const accountId=user.id;
 const {data:followRows,error:followError}=await client.from('user_follows').select('following_id').eq('follower_id',accountId);
 if(followError){$('onlineFriendsCount')&&($('onlineFriendsCount').textContent='0 Online');box.innerHTML='<p class="hint">ទាញបញ្ជីមិត្តភក្តិមិនបាន។</p>';console.warn(followError);return}
 const ids=[...new Set((followRows||[]).map(x=>String(x.following_id||'')).filter(x=>x&&x!==user.id))];
 if(!ids.length){$('onlineFriendsCount')&&($('onlineFriendsCount').textContent='0 Online');box.innerHTML='<p class="hint">មិនទាន់មានមិត្តភក្តិទេ។ ចាប់ផ្ដើម Add Friend ជាមុន។</p>';return}
 const presenceMap=onlinePresenceMap(),online=onlinePresenceIds();
 const profilesResult=await client.from('profiles').select('id,display_name,avatar_url').in('id',ids);
 if(profilesResult.error){$('onlineFriendsCount')&&($('onlineFriendsCount').textContent='0 Online');box.innerHTML='<p class="hint">ទាញ Profile មិត្តភក្តិមិនបាន។</p>';console.warn(profilesResult.error);return}
 // Live Presence alone determines online and current-room status; old room_members rows are ignored.
 const roomIds=[...new Set(ids.map(id=>String(presenceMap.get(id)?.room_id||'')).filter(Boolean))];
 let roomMap=new Map();
 if(roomIds.length){
  const roomsResult=await client.from('rooms').select('id,title,room_code,host_id').in('id',roomIds);
  if(!roomsResult.error)roomMap=new Map((roomsResult.data||[]).map(room=>[String(room.id),room]));
  else console.warn('Friend room lookup failed:',roomsResult.error);
 }
 const ownerIds=[...new Set([...roomMap.values()].map(room=>String(room.host_id||'')).filter(Boolean))];
 let ownerMap=new Map();
 if(ownerIds.length){
  const ownersResult=await client.from('profiles').select('id,display_name').in('id',ownerIds);
  if(!ownersResult.error)ownerMap=new Map((ownersResult.data||[]).map(owner=>[String(owner.id),owner.display_name||'ម្ចាស់ Room']));
  else console.warn('Room owner lookup failed:',ownersResult.error);
 }
 const profiles=new Map((profilesResult.data||[]).map(p=>[String(p.id),p]));
  const people=ids.map(id=>{const presence=presenceMap.get(id)||{};const room=presence.room_id?roomMap.get(String(presence.room_id)):null;return {profile:profiles.get(id),presence,room:room||null,isOnline:online.has(id)}}).filter(x=>x.profile).sort((a,b)=>Number(b.isOnline)-Number(a.isOnline));
  const onlineCount=people.filter(person=>person.isOnline).length;
  const countLabel=$('onlineFriendsCount');if(countLabel)countLabel.textContent=onlineCount+' Online';
  if(!people.length){box.innerHTML='<p class="hint">មិនទាន់មានមិត្តភក្តិទេ។ ចាប់ផ្ដើម Add Friend ជាមុន។</p>';return}
  box.innerHTML=people.map(({profile:p,presence,room,isOnline})=>{
   const name=p.display_name||'មិត្តភក្តិ';
   const avatar=p.avatar_url?'<img src="'+escapePostHtml(p.avatar_url)+'" alt="'+escapePostHtml(name)+'">':'<span>'+escapePostHtml(name.slice(0,1).toUpperCase())+'</span>';
   const roomId=room?.id||'';
   const roomTitle=String(room?.title||presence.room_title||'NANORA Voice');
   const roomCode=String(room?.room_code||presence.room_code||'');
   const ownerName=(room?.host_id?ownerMap.get(String(room.host_id)):null)||presence.room_owner_name||'ម្ចាស់ Room មិនស្គាល់';
   const inRoom=isOnline&&!!roomId;
   const statusText=!isOnline?'⚫ Offline':inRoom?'🎙️ កំពុងនៅក្នុង Room របស់ '+escapePostHtml(ownerName):'🟢 Online';
   const roomStatus='<small class="online-friend-room">'+statusText+'</small>';
   const joinButton=inRoom?'<button type="button" class="online-friend-join" data-friend-room-id="'+escapePostHtml(roomId)+'" data-friend-room-title="'+escapePostHtml(roomTitle)+'" data-friend-room-code="'+escapePostHtml(roomCode)+'">ចូលតាមមិត្ត</button>':'';
   return '<div class="person online-friend-card '+(isOnline?'is-online':'is-offline')+'" title="'+escapePostHtml(name)+'"><div class="face online-friend-avatar">'+avatar+(isOnline?'<i class="online-friend-dot" aria-label="Online"></i>':'')+'</div><div class="online-friend-meta"><b>'+escapePostHtml(name)+'</b>'+roomStatus+'</div>'+joinButton+'</div>';
  }).join('');
  box.querySelectorAll('[data-friend-room-id]').forEach(b=>{b.onclick=async()=>{if(!user){page('auth');toast('សូម Login មុនចូលបន្ទប់');return}if(b.dataset.joining==='true')return;b.dataset.joining='true';b.disabled=true;try{await joinVoiceRoom(b.dataset.friendRoomId,b.dataset.friendRoomTitle||'NANORA Voice',b.dataset.friendRoomCode||'')}catch(e){toast('ចូល Room មិត្តភក្តិមិនបាន៖ '+(e.message||String(e)))}finally{b.dataset.joining='false';b.disabled=false}}});
}
let onlineFriendsRefreshTimer=null;
function startOnlinePresence(){
 if(!client||!user)return;
 if(onlineFriendsRefreshTimer){clearInterval(onlineFriendsRefreshTimer);onlineFriendsRefreshTimer=null}
 if(onlinePresenceChannel){client.removeChannel(onlinePresenceChannel);onlinePresenceChannel=null}
 const accountId=user.id;
 onlinePresenceChannel=client.channel('nanora-online-presence',{config:{presence:{key:accountId}}})
 .on('presence',{event:'sync'},()=>{if(user?.id===accountId){loadOnlineFriends();updateChatPeerPresenceStatus()}})
 .subscribe(async status=>{
  if(status==='SUBSCRIBED'&&user?.id===accountId){
   if(currentVoiceRoomId)await trackOnlineRoom(currentVoiceRoomId,$('voiceRoomTitle')?.textContent||'NANORA Voice',currentVoiceDisplayId||'');
   else {const {error}=await onlinePresenceChannel.track({user_id:accountId,online_at:new Date().toISOString(),room_id:null,room_title:'',room_code:''});if(error)console.warn('Presence track failed:',error)}
   await loadOnlineFriends();
   if(!onlineFriendsRefreshTimer)onlineFriendsRefreshTimer=setInterval(()=>{if(user?.id===accountId)loadOnlineFriends()},5000);
  }
 });
}
function stopOnlinePresence(){if(onlineFriendsRefreshTimer){clearInterval(onlineFriendsRefreshTimer);onlineFriendsRefreshTimer=null}if(onlinePresenceChannel&&client)client.removeChannel(onlinePresenceChannel);onlinePresenceChannel=null;const box=$('people');if(box&&!user)box.innerHTML='<p class="hint">សូម Login ដើម្បីមើលមិត្តភក្តិ Online។</p>'}
function renderPeople(){loadOnlineFriends()}
function roomHtml(r,participants=[]){
 const roomCode=String(r[4]||'');
 const isPrivate=String(r[2]||'').toLowerCase().includes('private');
 const title=String(r[1]||'NANORA Voice');
 const detail=String(r[2]||'NANORA · Public');
 const art=String(r[0]||'🎙️');
 const joinAttrs=r[3]?'data-room-id="'+escapeVoiceText(r[3])+'"':'data-join="'+escapeVoiceText(title)+'"';
 const avatars=participants.slice(0,3).map(person=>{const name=String(person.display_name||'មិត្តភក្តិ');return '<span class="room-real-avatar" title="'+escapeVoiceText(name)+'">'+(person.avatar_url?'<img src="'+escapeVoiceText(person.avatar_url)+'" alt="'+escapeVoiceText(name)+'">':escapeVoiceText(name.slice(0,1).toUpperCase()))+'</span>'}).join('');
 const live=participants.length>0;
 const liveLabel=live?'● LIVE · '+participants.length:'○ 0 Online';
 return '<article class="room voice-room-card"><div class="room-cover '+(isPrivate?'private':'')+'"><span class="room-cover-symbol">'+art+'</span><span class="room-live-pill '+(live?'is-live':'is-idle')+'">'+liveLabel+'</span><div class="room-avatar-stack">'+(avatars||'<span class="room-no-live">មិនទាន់មានអ្នក Online</span>')+'</div></div><div class="room-info"><b>'+escapeVoiceText(title)+'</b><small>🎙️ '+escapeVoiceText(detail)+' · '+(isPrivate?'Private':'Public')+(roomCode?' · ROOM ID: '+escapeVoiceText(roomCode):'')+'</small></div><button class="join" '+joinAttrs+'>ចូលរួម</button></article>';
}
async function renderLiveRoomCards(rooms){
 const presence=onlinePresenceChannel?.presenceState?.()||{};
 const entries=Object.values(presence).flat().filter(entry=>entry?.user_id&&entry?.room_id);
 const roomIds=new Set(rooms.map(room=>String(room.id||room[3]||'')));
 const liveEntries=entries.filter(entry=>roomIds.has(String(entry.room_id)));
 const ids=[...new Set(liveEntries.map(entry=>String(entry.user_id)))];
 let profileMap=new Map();
 if(ids.length&&client){const {data,error}=await client.from('profiles').select('id,display_name,avatar_url').in('id',ids);if(!error)profileMap=new Map((data||[]).map(profile=>[String(profile.id),profile]));else console.warn('Room card live profile lookup failed:',error)}
 const byRoom=new Map();
 liveEntries.forEach(entry=>{const roomId=String(entry.room_id);const profile=profileMap.get(String(entry.user_id));if(!profile)return;if(!byRoom.has(roomId))byRoom.set(roomId,[]);if(!byRoom.get(roomId).some(person=>String(person.id)===String(profile.id)))byRoom.get(roomId).push({...profile,id:profile.id})});
 return rooms.map(room=>{const id=String(room.id||room[3]||'');const row=Array.isArray(room)?room:[room.is_locked?'🔒':'🎙️',room.title,(room.topic||'NANORA')+' · '+room.room_type+(room.is_locked?' · 🔒 LOCKED':''),room.id,room.room_code];return roomHtml(row,byRoom.get(id)||[])}).join('');
}
async function loadPartyRooms(tab='Following'){
 const box=$('feedList');if(!box)return;
 if(!client){box.innerHTML='<p class="hint">សូមភ្ជាប់គណនីដើម្បីមើល Party Room។</p>';return}
 box.innerHTML='<p class="hint">កំពុងស្វែងរក Party Room...</p>';
 let query=client.from('rooms').select('id,title,topic,room_type,host_id,room_code,created_at,is_locked').eq('room_type','Public').order('created_at',{ascending:false}).limit(100);
 const result=await query;
 if(result.error){box.innerHTML='<p class="hint">ទាញ Room មិនបាន៖ '+escapeVoiceText(result.error.message)+'</p>';return}
 let rooms=result.data||[];
 if(tab==='Following'){
  if(!user){box.innerHTML='<p class="hint">សូម Login ដើម្បីមើល Room របស់អ្នកដែលបាន Follow។</p>';return}
  const f=await client.from('user_follows').select('following_id').eq('follower_id',user.id);
  if(f.error){box.innerHTML='<p class="hint">ទាញបញ្ជី Follow មិនបាន៖ '+escapeVoiceText(f.error.message)+'</p>';return}
  const ids=(f.data||[]).map(x=>x.following_id);
  rooms=rooms.filter(r=>ids.includes(r.host_id));
 }else if(tab==='For You'){
  rooms=[...rooms].sort(()=>Math.random()-.5);
 }else if(tab==='Latest'){
  rooms.sort((x,y)=>new Date(y.created_at)-new Date(x.created_at));
 }
 if(!rooms.length){box.innerHTML='<p class="hint">'+(tab==='Following'?'មិនទាន់មាន Room ពីមិត្តដែលអ្នក Follow ទេ។':'មិនទាន់មាន Party Room ទេ។')+'</p>';return}
 box.innerHTML=await renderLiveRoomCards(rooms);
 bindRoomJoins();
 if(rooms.length)warmVoiceToken(rooms[0].id);
}
function renderRooms(){loadRooms()}
async function loadRooms(){
 if(!client){const message='<p class="hint">សូមភ្ជាប់គណនី ដើម្បីមើល Party Room ពិតៗ។</p>';if($('roomCards'))$('roomCards').innerHTML=message;if($('allRooms'))$('allRooms').innerHTML=message;return;}
 const {data,error}=await client.from('rooms').select('id,title,topic,room_type,room_code,created_at,is_locked').order('created_at',{ascending:false}).limit(50);
 if(error){
  const message='<p class="hint">មិនអាចទាញបន្ទប់បាន៖ '+escapeVoiceText(error.message)+'</p>';
  if($('roomCards'))$('roomCards').innerHTML=message;if($('allRooms'))$('allRooms').innerHTML=message;return;
 }
 const rooms=(data||[]).map(r=>[r.is_locked?'🔒':(r.room_type==='Private'?'🔐':'🎙️'),r.title,(r.topic||'NANORA')+' · '+r.room_type+(r.is_locked?' · 🔒 LOCKED':''),r.id,r.room_code]);
 if($('roomCards'))$('roomCards').innerHTML=rooms.length?await renderLiveRoomCards(rooms.slice(0,2)):'<p class="hint">មិនទាន់មានបន្ទប់សាធារណៈទេ។ សូមបង្កើតបន្ទប់មួយសិន។</p>';
 $('allRooms').innerHTML=rooms.length?await renderLiveRoomCards(rooms):'<p class="hint">មិនទាន់មានបន្ទប់ទេ។ ចុច + ដើម្បីបង្កើតបន្ទប់ដំបូង។</p>';
 bindRoomJoins();
 if(rooms.length)warmVoiceToken(rooms[0].id);
}
let liveRoom=null,liveKitModule=null,currentVoiceRoomId=null,currentVoiceHostId=null,currentVoiceDisplayId=null,currentVoiceRoomLocked=false,roomLockChannel=null,coinBalance=0,currentVoiceRoomLevel=1,currentVoiceRoomExperience=0,myVoiceSeatIndex=0,partyLevelTimer=null,partyLevelChannel=null,partyLevelSnapshot=null;const voiceSeatAssignments=new Map();
async function refreshPartyLevel(){
 if(!client||!user||!currentVoiceRoomId)return null;
 const {data,error}=await client.rpc('nan_party_level_get',{target_room_id:currentVoiceRoomId});
 if(error){console.warn('Party Level load failed:',error);return null}
 partyLevelSnapshot=data||{};
 currentVoiceRoomLevel=Math.max(1,Math.min(10,Number(data.level)||1));
 currentVoiceRoomExperience=Number(data.total_experience)||0;
 const modal=document.getElementById('voicePartyLevelModal');
 if(modal){
  const level=currentVoiceRoomLevel,inside=Number(data.level_experience)||0,remaining=Number(data.experience_remaining)||0;
  const current=modal.querySelector('#voicePartyLevelCurrent'),remain=modal.querySelector('#voicePartyLevelRemaining'),progress=modal.querySelector('#voicePartyLevelProgress');
  if(current)current.textContent='Lv.'+level;
  if(remain)remain.textContent=level>=10?'MAX LEVEL':'Still need '+remaining.toLocaleString()+' experience to upgrade';
  if(progress)progress.style.width=(level>=10?100:Math.min(100,inside/50000*100))+'%';
  const emblem=modal.querySelector('#voicePartyLevelEmblem');if(emblem)emblem.innerHTML='<img src="./assets/party-rank-badge.svg" alt="NANORA Rank Badge" style="display:block;width:132px;height:132px;object-fit:contain;margin:auto;filter:drop-shadow(0 5px 8px rgba(255,190,75,.32))">';
  const time=Number(data.time_experience_today)||0,diamonds=Number(data.diamond_spent_today)||0,diamondExp=Math.floor(diamonds/10);
  const timeBar=modal.querySelector('#voicePartyTimeProgress'),diamondBar=modal.querySelector('#voicePartyDiamondProgress');
  if(timeBar)timeBar.style.width=Math.min(100,time/4000*100)+'%';
  if(diamondBar)diamondBar.style.width=Math.min(100,diamonds/36000*100)+'%';
  const timeValue=modal.querySelector('#voicePartyTimeValue'),diamondValue=modal.querySelector('#voicePartyDiamondValue'),timeMine=modal.querySelector('#voicePartyTimeMine'),diamondMine=modal.querySelector('#voicePartyDiamondMine');
  if(timeValue)timeValue.textContent=time.toLocaleString()+'/4000';
  if(diamondValue)diamondValue.textContent=diamonds.toLocaleString()+'/36000';
  if(timeMine)timeMine.textContent='My contribution:'+time.toLocaleString();
  if(diamondMine)diamondMine.textContent='My contribution:'+diamondExp.toLocaleString();
 }
 return data;
}
async function stopPartyLevelTracking(){
 if(partyLevelTimer){clearInterval(partyLevelTimer);partyLevelTimer=null}
 if(partyLevelChannel&&client){try{await client.removeChannel(partyLevelChannel)}catch(e){}partyLevelChannel=null}
}
async function startPartyLevelTracking(roomId){
 await stopPartyLevelTracking();
 if(!client||!user||!roomId)return;
 await refreshPartyLevel();
 partyLevelChannel=client.channel('nan-party-level-'+roomId).on('postgres_changes',{event:'*',schema:'public',table:'room_party_levels',filter:'room_id=eq.'+roomId},()=>{refreshPartyLevel().catch(e=>console.warn('Party Level refresh failed',e))}).subscribe();
 partyLevelTimer=setInterval(async()=>{
  if(!liveRoom||String(currentVoiceRoomId)!==String(roomId)||!user)return;
  const {error}=await client.rpc('nan_party_level_add_time',{target_room_id:roomId});
  if(error)console.warn('Party time experience failed:',error.message);
  await refreshPartyLevel();
 },300000);
}

let voiceTokenCache=new Map();
async function requestVoiceToken(roomId){
 const key=String(roomId),cached=voiceTokenCache.get(key);
 if(cached&&cached.expires>Date.now())return cached.promise;
 const promise=(async()=>{
  const sdkPromise=liveKitModule?Promise.resolve(liveKitModule):import('https://cdn.jsdelivr.net/npm/livekit-client@2/+esm').then(mod=>(liveKitModule=mod));
  async function getFreshAccessToken(forceRefresh=false){
   let sessionResult=await client.auth.getSession();
   if(sessionResult.error)throw sessionResult.error;
   let session=sessionResult.data.session;
   if(forceRefresh||!session?.access_token||(session.expires_at&&session.expires_at*1000<Date.now()+60000)){
    const refreshed=await client.auth.refreshSession();
    if(refreshed.error)throw refreshed.error;
    session=refreshed.data.session;
   }
   if(!session?.access_token)throw new Error('សូមចូលគណនី NANORA ម្តងទៀត');
   return session.access_token;
  }
  const sdk=await sdkPromise;
  let accessToken=await getFreshAccessToken();
  let result=await client.functions.invoke('livekit-token',{body:{roomName:key},headers:{Authorization:`Bearer ${accessToken}`}});
  const status=result.error?.context?.status;
  const message=String(result.error?.message||'');
  if(result.error&&(status===401||/unauthorized|jwt|token expired/i.test(message))){
   accessToken=await getFreshAccessToken(true);
   result=await client.functions.invoke('livekit-token',{body:{roomName:key},headers:{Authorization:`Bearer ${accessToken}`}});
  }
  if(result.error)throw result.error;
  if(!result.data?.token||!result.data?.url)throw new Error(result.data?.error||'Token ឬ LiveKit URL មិនមាន');
  return {data:result.data,sdk};
 })();
 voiceTokenCache.set(key,{expires:Date.now()+45000,promise});
 promise.catch(error=>{if(voiceTokenCache.get(key)?.promise===promise)voiceTokenCache.delete(key);recoverInvalidRefreshToken(error)});
 return promise;
}
function warmVoiceToken(roomId){
 if(!user||!roomId)return;
 requestVoiceToken(roomId).catch(error=>console.warn('Party token prefetch failed:',error));
}
function voiceSeatLimit(level=currentVoiceRoomLevel){const roomLevel=Math.max(1,Math.min(10,Number(level)||1));return roomLevel===10?20:roomLevel>=5?15:10}
async function openVoiceBanList(){
 if(!client||!user||!currentVoiceRoomId){toast('សូមចូលក្នុង Room ជាមុន');return}
 $('voiceMoreMenu').hidden=true;$('voiceMoreTop').setAttribute('aria-expanded','false');
 const {data,error}=await client.rpc('nan_room_list_bans',{target_room_id:currentVoiceRoomId});
 if(error){toast('ទាញបញ្ជី Ban មិនបាន៖ '+error.message);return}
 let modal=document.getElementById('voiceBanListModal');
 if(!modal){
  modal=document.createElement('div');modal.id='voiceBanListModal';
  modal.style.cssText='position:fixed;inset:0;z-index:100005;background:#090514cc;display:grid;place-items:center;padding:18px;box-sizing:border-box;';
  modal.innerHTML='<section style="width:100%;max-width:420px;max-height:78dvh;overflow:auto;background:#24163e;color:#e8bd4e;border:1px solid #694a91;border-radius:20px;padding:18px;box-sizing:border-box;"><header style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;"><b style="font-size:18px;">⛔ បញ្ជីអ្នកត្រូវបាន Ban</b><button id="voiceBanListClose" type="button" style="background:#493263;color:#e8bd4e;border:0;border-radius:12px;padding:6px 12px;font-size:20px;">×</button></header><div id="voiceBanListRows"></div></section>';
  document.body.appendChild(modal);
  modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});
  modal.querySelector('#voiceBanListClose').onclick=()=>modal.remove();
 }
 const rows=modal.querySelector('#voiceBanListRows');
 const render=items=>{
  rows.innerHTML=items.length?items.map(p=>'<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #ffffff22;">'+(p.avatar_url?'<img src="'+escapeVoiceText(p.avatar_url)+'" style="width:40px;height:40px;border-radius:50%;object-fit:cover;" alt="">':'<span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#63458a;">'+escapeVoiceText((p.display_name||'N').slice(0,1))+'</span>')+'<span style="flex:1;min-width:0;"><b style="display:block;">'+escapeVoiceText(p.display_name||'NAN Friend')+'</b><small style="opacity:.7;">ID: '+escapeVoiceText(p.profile_id||'—')+'</small></span><button type="button" data-unban-user="'+escapeVoiceText(p.user_id)+'" style="background:#8b5cf6;color:#e8bd4e;border:0;border-radius:12px;padding:9px 12px;font-weight:700;">♻️ Unban</button></div>').join(''):'<p style="text-align:center;opacity:.75;padding:20px 0;">មិនមានគណនីត្រូវបាន Ban ក្នុង Room នេះទេ។</p>';
  rows.querySelectorAll('[data-unban-user]').forEach(btn=>btn.onclick=async()=>{
   const target=btn.dataset.unbanUser;
   if(!await nanAppDialog({title:'Unban សមាជិក',message:'ដក Ban គណនីនេះ ហើយអនុញ្ញាតឱ្យចូល Room វិញ?',confirmText:'Unban'}))return;
   btn.disabled=true;
   const {data,error}=await client.rpc('nan_room_moderate_member',{target_room_id:currentVoiceRoomId,target_user_id:target,moderation_action:'unban'});
   if(error||data===false){btn.disabled=false;toast('Unban មិនបាន៖ '+(error?.message||'សកម្មភាពមិនបានអនុវត្ត'));return}
   toast('បាន Unban ហើយ អាចចូល Room វិញបាន');
   const {data:latest,error:reloadError}=await client.rpc('nan_room_list_bans',{target_room_id:currentVoiceRoomId});
   if(reloadError){toast('បាន Unban ប៉ុន្តែទាញបញ្ជីឡើងវិញមិនបាន');return}
   render(latest||[]);
  });
 };
 render(data||[]);
 modal.style.display='grid';
}
function ensureVoicePanel(){
 const existingPanel=$('voicePanel');
 if(existingPanel)existingPanel.remove();
 const panel=document.createElement('div');panel.id='voicePanel';panel.className='voice-panel hidden';panel.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;z-index:99999;background:linear-gradient(160deg,#21143e,#130d29 58%,#100b20);display:none;place-items:stretch;padding:0;box-sizing:border-box;overflow:hidden;';
 panel.innerHTML='<div class="voice-card voice-room-lit"><header class="voice-lit-header"><button id="voiceClose" class="voice-close" aria-label="ត្រឡប់">‹</button><div class="voice-lit-title"><div class="voice-room-name-row"><h2 id="voiceRoomTitle">Voice Room</h2><button id="voiceEditRoomTitleButton" class="voice-room-edit-title" type="button" aria-label="Edit Room" title="Edit Room">✎</button></div><div class="voice-id-row"><small>ROOM ID: <span id="voiceRoomCode">—</span></small><button type="button" class="voice-id-copy" data-copy-voice-id="room" aria-label="ចម្លង ROOM ID"><img src="https://cdn-icons-png.flaticon.com/512/1622/1622069.png" alt=""></button></div></div><span id="voiceMemberCount" class="voice-member-count">1</span><span id="voiceRoomLockIndicator" hidden style="font-size:9px;font-weight:700;color:#ffd76a;background:#513b1b;border:1px solid #9a7536;border-radius:12px;padding:2px 5px;white-space:nowrap;line-height:1.2">🔒 LOCKED</span><div class="voice-more-wrap voice-more-top"><button id="voiceMoreTop" class="voice-mini-btn voice-round-btn voice-menu-button" type="button" aria-label="ម៉ឺនុយ" aria-expanded="false">⋯</button><div id="voiceMoreMenu" class="voice-more-menu" hidden><button id="voiceMenuInvite" type="button">👥 Invite Friend</button><button id="voiceMenuPartyMode" type="button">🎉 Party Mode</button><button id="voiceMenuDecoration" type="button">✨ Decoration</button><button id="voiceMenuLockRoom" type="button">🔒 Lock Party</button><button id="voiceMenuBlockAnimation" type="button">🚫 Block Animation</button><button id="voiceMenuOffMic" type="button">🎤 Open Off-mic</button><button id="voiceMenuLeave" type="button">→ Exit</button></div></div></header><div class="voice-room-reward"><b>👑 NANORA</b><span>🎁</span></div><p id="voiceStatus" class="voice-status">កំពុងភ្ជាប់...</p><div id="voiceSeatLevel" class="voice-seat-level">ROOM LEVEL 1 · 10 កៅអី</div><div id="voicePeople" class="voice-people"></div><section class="voice-party-tools"><div id="voiceChatMessages" class="voice-chat-messages voice-chat-inline" aria-live="polite"></div><div class="voice-tool-row"><div class="voice-control-group"><button id="voiceSound" class="voice-mini-btn voice-round-btn" aria-label="បិទសំឡេង" title="បិទសំឡេង">📢</button><button id="voiceMute" class="voice-mini-btn voice-round-btn" aria-label="បិទ Mic" title="បិទ Mic">🎤</button></div><form id="voiceChatForm" class="voice-chat-form voice-chat-inline-form"><input id="voiceChatInput" type="text" maxlength="300" placeholder="Enter" autocomplete="off" aria-label="សរសេរសារ Party"></form><button id="voiceEmoji" class="voice-mini-btn voice-round-btn voice-extra-btn" type="button" aria-label="Emoji">😊</button><button id="voiceRoomItem" class="voice-mini-btn voice-round-btn voice-extra-btn" type="button" aria-label="Item">🎴</button><button id="voiceGift" class="voice-mini-btn voice-round-btn" type="button" aria-label="Gift">🎁</button><div class="voice-more-wrap voice-more-bottom"><button id="voiceMore" class="voice-mini-btn voice-round-btn voice-menu-button" type="button" aria-label="ម៉ឺនុយ" aria-expanded="false">☰</button><div id="voiceMoreMenuBottom" class="voice-more-menu" hidden><button id="voiceMenuMusicBottom" type="button">🎧 Music</button><button id="voiceMenuLeaveBottom" type="button">ចាកចេញ</button></div></div></div></section><div id="voiceAudio" class="voice-audio"></div><div id="voiceEditRoomSheet" class="voice-edit-room-overlay" hidden><section class="voice-edit-room-sheet" role="dialog" aria-modal="true" aria-labelledby="voiceEditRoomTitle"><div class="voice-edit-room-handle"></div><header><h2 id="voiceEditRoomTitle">✏️ Edit Room</h2><button id="voiceEditRoomClose" type="button" aria-label="បិទ">×</button></header><div class="voice-edit-room-scroll"><div class="voice-edit-id-row"><span>Party ID <b id="voiceEditRoomId">—</b></span><button id="voiceEditRoomCopy" type="button">Copy</button></div><label class="voice-edit-label">Party Name<input id="voiceEditRoomName" maxlength="60" placeholder="ដាក់ឈ្មោះ Party"></label><div class="voice-edit-followers"><div><b>Followers</b><span id="voiceEditFollowersCount">0</span></div><div id="voiceEditFollowersAvatars" class="voice-edit-followers-avatars"></div></div><label class="voice-edit-label">Party Rules<textarea id="voiceEditRules" rows="3" maxlength="300" placeholder="សរសេរ Party Rules..."></textarea></label><div class="voice-edit-rules-send"><button id="voiceEditRulesSend" type="button">Send</button></div><div class="voice-edit-level"><div><b>Party Level</b><span id="voiceEditLevelValue">Level 1</span></div><button id="voiceEditLevelView" type="button">View</button></div></div><button id="voiceEditRoomSubmit" class="voice-edit-submit" type="button">Submit</button></section></div><div id="voiceRulesModal" class="voice-rules-modal" hidden><div class="voice-rules-card" role="dialog" aria-modal="true" aria-labelledby="voiceRulesTitle"><button id="voiceRulesClose" class="voice-rules-close" type="button" aria-label="បិទ">×</button><div class="voice-rules-icon">📜</div><h2 id="voiceRulesTitle">NANORA Rules</h2><p class="voice-rules-welcome">Welcome to NANORA 💜</p><p>យើងលើកកម្ពស់ការជជែកប្រកបដោយភាពរួសរាយ ស្មើភាព និងសុវត្ថិភាព។</p><ul><li>គោរពមិត្តភក្តិគ្រប់រូប។</li><li>កុំប្រើពាក្យមិនសមរម្យ ឬប្រមាថអ្នកដទៃ។</li><li>កុំរំខាន ឬបង្ខំអ្នកដទៃ។</li><li>កុំចែករំលែកព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នកដទៃ។</li><li>កុំផ្ញើ Spam ឬផ្សព្វផ្សាយដោយគ្មានការអនុញ្ញាត។</li><li>អ្នកគ្រប់គ្រងអាចដកសមាជិកដែលបំពានច្បាប់។</li></ul><button id="voiceRulesOk" type="button">យល់ព្រម</button></div></div></div></div>';
 const card=panel.querySelector('.voice-card');if(card)card.style.cssText='width:100%;max-width:none;height:100%;max-height:none;min-height:100%;overflow:auto;box-sizing:border-box;background:radial-gradient(ellipse at 50% 0%,#45266f 0%,transparent 55%),linear-gradient(160deg,#21143e,#130d29 58%,#100b20);color:#e8bd4e;border:0;border-radius:0;padding:calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom));box-shadow:none;display:flex;flex-direction:column;justify-content:flex-start;';
 document.body.appendChild(panel);
 panel.addEventListener('click',async event=>{
  const profileSeat=event.target.closest('#voicePeople .voice-person.occupied[data-voice-user]');
  if(profileSeat){const profileUserId=profileSeat.dataset.voiceUser;if(profileUserId){event.preventDefault();event.stopPropagation();await openCommunityProfile(profileUserId);}return;}
  const button=event.target.closest('[data-copy-voice-id]');
  if(!button)return;
  const value=button.dataset.copyVoiceId==='room'?currentVoiceDisplayId:user?.user_metadata?.profile_id;
  if(!value){toast('ID មិនទាន់មានទេ');return}
  try{
   if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(String(value));
   else{
    const field=document.createElement('textarea');field.value=String(value);field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();
    const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('copy failed');
   }
   toast((button.dataset.copyVoiceId==='room'?'ROOM ID':'PROFILE ID')+' បានចម្លងហើយ');
  }catch(error){toast('ចម្លងមិនបាន សូមសាកម្ដងទៀត')}
 });
 if($('voiceChatForm'))$('voiceChatForm').onsubmit=sendVoiceChatMessage;
 
 const nanPartyStickers=[
  {id:'deer-kiss',icon:'🦌💕',label:'ថើបមួយ'},
  {id:'deer-love',icon:'🦌💋',label:'ស្រឡាញ់'},
  {id:'deer-cheer',icon:'🦌🙌',label:'អបអរ'},
  {id:'deer-cry',icon:'🦌😭',label:'យំ'},
  {id:'deer-laugh',icon:'🦌😂',label:'សើច'},
  {id:'deer-cool',icon:'🦌😎',label:'ឡូយ'},
  {id:'deer-sleep',icon:'🦌😴',label:'ងងុយ'},
  {id:'deer-happy',icon:'🦌🥰',label:'រីករាយ'},
  {id:'deer-cheers',icon:'🦌🥂',label:'ជល់កែវ'},
  {id:'deer-wow',icon:'🦌😲',label:'ភ្ញាក់ផ្អើល'},
  {id:'deer-ten',icon:'🎰',label:'សំណាង'},
  {id:'deer-dice',icon:'🎲',label:'ឡុកឡាក់'},
  {id:'deer-dice2',icon:'🎲🎲',label:'លេងហ្គេម'},
  {id:'deer-peace',icon:'✌️',label:'សន្តិភាព'},
  {id:'deer-angry',icon:'🦌😡',label:'ខឹង'},
  {id:'deer-shy',icon:'🦌🥺',label:'អៀន'},
  {id:'deer-mad',icon:'🦌😤',label:'មួម៉ៅ'},
  {id:'deer-music',icon:'🦌🎤',label:'ច្រៀង'},
  {id:'deer-heart',icon:'🦌❤️',label:'បេះដូង'},
  {id:'deer-thanks',icon:'🦌🙏',label:'អរគុណ'}
 ];
 const stickerButton=st=>'<button type="button" class="voice-sticker voice-cartoon-sticker" data-sticker="'+st.id+'" aria-label="'+st.label+'" title="'+st.label+'"><span class="voice-sticker-art">'+st.icon+'</span></button>';
 panel.insertAdjacentHTML('beforeend',`<div id="voiceEmojiPicker" class="voice-emoji-picker" hidden>
   <div class="voice-emoji-grip"></div>
   <div class="voice-emoji-heading">ប្រើថ្មីៗ</div>
   <div class="voice-emoji-grid recent">${nanPartyStickers.slice(0,10).map(stickerButton).join('')}</div>
   <div class="voice-emoji-heading all">Sticker ទាំងអស់</div>
   <div class="voice-emoji-grid all">${nanPartyStickers.map(stickerButton).join('')}</div>
 </div>`);
 panel.insertAdjacentHTML('beforeend',`<div id="voiceGiftOverlay" class="voice-gift-overlay" hidden>
  <section class="voice-gift-sheet" role="dialog" aria-modal="true" aria-label="Gifts">
   <header class="voice-gift-header"><span class="voice-gift-send-label">Send Gift to</span><div class="voice-gift-recipient-wrap"><select id="voiceGiftRecipient" aria-label="ជ្រើសរើសអ្នកទទួល Gift" tabindex="-1"><option value="">ជ្រើសរើសសមាជិក</option></select><button id="voiceGiftRecipientButton" class="voice-gift-recipient-button" type="button" aria-haspopup="listbox" aria-expanded="false"><span class="voice-gift-recipient-avatar">👤</span><span id="voiceGiftRecipientName">ជ្រើសរើសសមាជិក</span></button><div id="voiceGiftRecipientList" class="voice-gift-recipient-list" role="listbox" aria-label="សមាជិកក្នុង Room" hidden></div></div><button id="voiceGiftClose" type="button" aria-label="បិទ">×</button></header>
   <nav class="voice-gift-tabs" aria-label="Gift categories"><button class="active" data-gift-tab="Gift">Gift⌄</button><button data-gift-tab="Cambodia">🇰🇭 KH</button><button data-gift-tab="Ring">Ring</button><button data-gift-tab="Toy">Toy</button><button data-gift-tab="Souvenir">Souvenir</button><button data-gift-tab="Privilege">Privilege</button></nav>
   <div class="voice-gift-charm">Recipient's Charm +1</div>
   <div id="voiceGiftGrid" class="voice-gift-grid"></div>
   <footer class="voice-gift-footer"><div class="voice-gift-wallet">💎 <b id="voiceGiftBalance">0</b></div><div class="voice-gift-quantity"><button id="voiceGiftQtyMinus" type="button">−</button><b id="voiceGiftQty">1</b><button id="voiceGiftQtyPlus" type="button">＋</button></div><button id="voiceGiftSend" class="voice-gift-send" type="button">Send</button></footer>
  </section>
 </div>`);
 const voiceGiftItems=[
  {id:'like',icon:'👍',name:'Like',price:1,tab:'Gift'},
  {id:'pinwheel',icon:'🎡',name:'Pinwheel',price:129,tab:'Gift'},
  {id:'lotus',icon:'🪷',name:'Lotus',price:399,tab:'Gift'},
  {id:'bouquet',icon:'💐',name:'Bouquet',price:29,tab:'Gift'},
  {id:'bugatti',icon:'🏎️',name:'Bugatti',price:15992,tab:'Gift'},
  {id:'cannon',icon:'🎉',name:'Celebration',price:1999,tab:'Gift'},
  {id:'fireworks',icon:'🎆',name:'Fireworks',price:999,tab:'Gift'},
  {id:'key',icon:'🗝️',name:'Golden Key',price:1999,tab:'Gift'},
  {id:'rose',icon:'🌹',name:'Golden Rose',price:199,tab:'Gift'},
  {id:'cats',icon:'😻',name:'Love Cats',price:999,tab:'Gift'},
  {id:'bear',icon:'🧸',name:'Bear',price:199,tab:'Gift'},
  {id:'sparkles',icon:'🎇',name:'Fireworks',price:1592,tab:'Gift'},
  {id:'noodle',icon:'🍜',name:'Noodle',price:199,tab:'Gift'},
  {id:'poop',icon:'💩',name:'Poop',price:9,tab:'Gift'},
  {id:'coffee',icon:'☕',name:'Coffee',price:9,tab:'Gift'},
  {id:'milktea',icon:'🧋',name:'Milk Tea',price:29,tab:'Gift'},
  {id:'chan-srak',icon:'🍱',name:'ចានស្រាក់',price:499,tab:'Cambodia',image:'./assets/chan-srak-gift.svg'},
  {id:'ring',icon:'💍',name:'Love Ring',price:299,tab:'Ring'},
  {id:'toy',icon:'🪀',name:'Toy',price:99,tab:'Toy'},
  {id:'souvenir',icon:'🎁',name:'Souvenir',price:199,tab:'Souvenir'},
  {id:'crown',icon:'👑',name:'Privilege',price:999,tab:'Privilege'}
 ];
 let selectedVoiceGift=voiceGiftItems[0],voiceGiftQuantity=1,activeVoiceGiftTab='Gift';
 let voiceGiftRecipients=[];
 const getVoiceGiftInRoomIds=()=>{
  if(!liveRoom||!liveRoom.localParticipant)return [];
  return [...liveRoom.remoteParticipants.values()].map(p=>String(p.identity)).filter(id=>id&&id!==String(user?.id));
 };
 const getVoiceGiftAllMemberIds=()=>{
  if(!liveRoom||!liveRoom.localParticipant||!user?.id)return [];
  return [...new Set([String(user.id),...getVoiceGiftInRoomIds()])];
 };
 const getVoiceGiftOnMicIds=()=>{
  if(!liveRoom||!liveRoom.localParticipant)return [];
  const participants=[liveRoom.localParticipant,...liveRoom.remoteParticipants.values()];
  return [...new Set(participants.filter(p=>p?.isMicrophoneEnabled===true).map(p=>String(p.identity||'')).filter(Boolean))];
 };
 const renderVoiceGiftRecipient=()=>{
  const select=$('voiceGiftRecipient'),list=$('voiceGiftRecipientList'),name=$('voiceGiftRecipientName'),avatar=$('voiceGiftRecipientButton')?.querySelector('.voice-gift-recipient-avatar');
  if(!select||!list)return;
  const value=select.value,selected=voiceGiftRecipients.find(p=>String(p.id)===value);
  const onMic=getVoiceGiftOnMicIds();
  const label=value==='all_on_mic'?'All in Mic':value==='all_in_party'?'All My Party':selected?.display_name||'ជ្រើសរើសសមាជិក';
  name.textContent=label;
  avatar.innerHTML=selected?.avatar_url?'<img src="'+escapeVoiceText(selected.avatar_url)+'" alt="">':value==='all_on_mic'?'🎙️':value==='all_in_party'?'👥':'👤';
  const row=(key,title,icon,detail)=>'<button type="button" class="voice-gift-recipient-option voice-gift-recipient-group'+(value===key?' selected':'')+'" role="option" aria-selected="'+(value===key)+'" data-recipient-id="'+key+'"><span class="voice-gift-recipient-option-avatar">'+icon+'</span><span class="voice-gift-recipient-option-copy"><span class="voice-gift-recipient-option-name">'+title+'</span><small>'+detail+'</small></span><span class="voice-gift-recipient-radio">'+(value===key?'<i></i>':'')+'</span></button>';
  const people=voiceGiftRecipients.filter(p=>String(p.id)!==String(user?.id)).map(p=>'<button type="button" class="voice-gift-recipient-option'+(String(p.id)===value?' selected':'')+'" role="option" aria-selected="'+(String(p.id)===value)+'" data-recipient-id="'+escapeVoiceText(p.id)+'"><span class="voice-gift-recipient-option-avatar">'+(p.avatar_url?'<img src="'+escapeVoiceText(p.avatar_url)+'" alt="">':'👤')+'</span><span class="voice-gift-recipient-option-copy"><span class="voice-gift-recipient-option-name">'+escapeVoiceText(p.display_name||'NAN Friend')+'</span></span><span class="voice-gift-recipient-radio">'+(String(p.id)===value?'<i></i>':'')+'</span></button>').join('');
  list.innerHTML=row('all_in_party','All My Party','👥',getVoiceGiftAllMemberIds().length+' សមាជិកក្នុង Party')+row('all_on_mic','All in Mic','🎙️',onMic.length+' សមាជិកកំពុងបើក Mic')+(people?'<div class="voice-gift-recipient-divider">សមាជិក</div>'+people:'<div class="voice-gift-recipient-empty">មិនមានសមាជិកផ្សេងទៀត</div>');
 };
 const loadVoiceGiftRecipients=async()=>{
  const select=$('voiceGiftRecipient');select.innerHTML='<option value="">កំពុងទាញសមាជិក...</option>';
  if(!client||!user||!currentVoiceRoomId||!liveRoom){voiceGiftRecipients=[];select.innerHTML='<option value="">សូមចូល Room ជាមុន</option>';if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();return}
  const ids=getVoiceGiftAllMemberIds();
  if(!ids.length){voiceGiftRecipients=[];select.innerHTML='<option value="">មិនមានសមាជិកផ្សេងទៀតក្នុង Room</option>';if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();return}
  const {data:profiles,error:profileError}=await client.from('profiles').select('id,display_name,avatar_url').in('id',ids);
  if(profileError)throw profileError;
  const inRoom=new Set(getVoiceGiftAllMemberIds());
  const profileMap=new Map((profiles||[]).map(p=>[String(p.id),p]));
  voiceGiftRecipients=ids.map(id=>profileMap.get(String(id))||{id,display_name:'NAN Friend',avatar_url:null});
  select.innerHTML='<option value="">ជ្រើសរើសអ្នកទទួល</option><option value="all_in_party">All My Party</option><option value="all_on_mic">All in Mic</option>'+voiceGiftRecipients.filter(p=>String(p.id)!==String(user.id)).map(p=>'<option value="'+escapeVoiceText(p.id)+'">'+escapeVoiceText(p.display_name||'NAN Friend')+'</option>').join('');
  if(voiceGiftRecipients.length===1)select.value=voiceGiftRecipients[0].id;
  if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();
 };
 const renderVoiceGifts=()=>{const grid=$('voiceGiftGrid');if(!grid)return;grid.innerHTML=voiceGiftItems.filter(item=>item.tab===activeVoiceGiftTab).map(item=>'<button type="button" class="voice-gift-item'+(selectedVoiceGift.id===item.id?' selected':'')+'" data-voice-gift="'+item.id+'"><span class="voice-gift-art">'+(item.image?'<img src="'+item.image+'" alt="'+item.name+'" loading="eager" decoding="async" referrerpolicy="no-referrer" onerror="this.remove();this.parentNode.textContent=\''+item.icon+'\'">':item.icon)+'</span><span class="voice-gift-name">'+item.name+'</span><span class="voice-gift-price">💎 '+item.price.toLocaleString()+'</span></button>').join('');$('voiceGiftBalance').textContent=Number(coinBalance||0).toLocaleString();};
 const openVoiceGifts=()=>{emojiPicker.hidden=true;const overlay=$('voiceGiftOverlay');overlay.hidden=false;renderVoiceGifts();requestAnimationFrame(()=>overlay.classList.add('is-open'));loadVoiceGiftRecipients().catch(error=>toast('ទាញសមាជិកមិនបាន៖ '+(error.message||String(error))));loadCoinBalance().then(()=>renderVoiceGifts()).catch(()=>{});};
 const recipientList=$('voiceGiftRecipientList'),recipientButton=$('voiceGiftRecipientButton');
 document.body.appendChild(recipientList);
 recipientButton.addEventListener('click',()=>{
  const list=recipientList,open=list.hidden;
  if(open){
   const rect=recipientButton.getBoundingClientRect(),width=Math.min(260,window.innerWidth-24);
   list.style.setProperty('position','fixed','important');
   list.style.setProperty('left',Math.max(12,Math.min(rect.left,window.innerWidth-width-12))+'px','important');
   list.style.setProperty('right','auto','important');
   list.style.setProperty('top',(rect.bottom+8)+'px','important');
   list.style.setProperty('width',width+'px','important');
   list.style.setProperty('z-index','99999','important');
  }
  list.hidden=!open;recipientButton.setAttribute('aria-expanded',String(open));
 });
 $('voiceGiftRecipientList').addEventListener('click',e=>{const option=e.target.closest('[data-recipient-id]');if(!option)return;$('voiceGiftRecipient').value=option.dataset.recipientId;$('voiceGiftRecipientList').hidden=true;$('voiceGiftRecipientButton').setAttribute('aria-expanded','false');if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();});
 $('voiceGiftRecipient').addEventListener('change',renderVoiceGiftRecipient);
 document.addEventListener('click',e=>{if(!e.target.closest('.voice-gift-recipient-wrap')&&!e.target.closest('#voiceGiftRecipientList')){$('voiceGiftRecipientList').hidden=true;$('voiceGiftRecipientButton').setAttribute('aria-expanded','false');}});

 const showVoiceGiftAnimation=(gift)=>{if(voiceAnimationsBlocked)return;const layer=document.createElement('div');layer.className='nanora-gift-show';layer.setAttribute('role','status');const icon=document.createElement('div');icon.className='nanora-gift-show-art';icon.textContent=gift.gift_icon||'🎁';const title=document.createElement('div');title.className='nanora-gift-show-title';title.textContent=(gift.sender_name||'មិត្តភក្តិ')+' ផ្ញើជូន '+(gift.recipient_name||'សមាជិក');const name=document.createElement('div');name.className='nanora-gift-show-name';name.textContent=(gift.gift_name||'Gift')+' ×'+Number(gift.quantity||1);layer.append(icon,title,name);if(Number(gift.diamonds_awarded)>0){const reward=document.createElement('div');reward.className='nanora-gift-show-reward';reward.textContent='+'+Number(gift.diamonds_awarded).toLocaleString()+' 💎';layer.append(reward)}document.body.appendChild(layer);requestAnimationFrame(()=>layer.classList.add('is-playing'));setTimeout(()=>{layer.classList.remove('is-playing');setTimeout(()=>layer.remove(),500)},3600);};
 const closeVoiceGifts=()=>{$('voiceGiftOverlay').hidden=true;};
 if($('voiceGift'))if($('voiceGift'))$('voiceGift').onclick=openVoiceGifts;
 if($('voiceGiftClose'))if($('voiceGiftClose'))$('voiceGiftClose').onclick=closeVoiceGifts;
 $('voiceGiftOverlay').addEventListener('click',e=>{if(e.target===$('voiceGiftOverlay'))closeVoiceGifts();});
 $('voiceGiftGrid').addEventListener('click',e=>{const button=e.target.closest('[data-voice-gift]');if(!button)return;selectedVoiceGift=voiceGiftItems.find(item=>item.id===button.dataset.voiceGift)||voiceGiftItems[0];renderVoiceGifts();});
 panel.querySelectorAll('[data-gift-tab]').forEach(button=>button.addEventListener('click',()=>{activeVoiceGiftTab=button.dataset.giftTab;panel.querySelectorAll('[data-gift-tab]').forEach(tab=>tab.classList.toggle('active',tab===button));selectedVoiceGift=voiceGiftItems.find(item=>item.tab===activeVoiceGiftTab)||voiceGiftItems[0];renderVoiceGifts();}));
 if($('voiceGiftQtyMinus'))if($('voiceGiftQtyMinus'))$('voiceGiftQtyMinus').onclick=()=>{voiceGiftQuantity=Math.max(1,voiceGiftQuantity-1);$('voiceGiftQty').textContent=voiceGiftQuantity;};
 if($('voiceGiftQtyPlus'))if($('voiceGiftQtyPlus'))$('voiceGiftQtyPlus').onclick=()=>{voiceGiftQuantity=Math.min(99,voiceGiftQuantity+1);$('voiceGiftQty').textContent=voiceGiftQuantity;};
 if($('voiceGiftSend'))if($('voiceGiftSend'))$('voiceGiftSend').onclick=async()=>{
  const selection=$('voiceGiftRecipient').value;
  if(!selection){toast('សូមជ្រើសរើសអ្នកទទួល Gift');return}
  if(!client||!user||!currentVoiceRoomId){toast('សូម Login និងចូល Room មុនផ្ញើ Gift');return}
  const currentlyInRoom=new Set(getVoiceGiftAllMemberIds());
  let recipientIds=selection==='all_on_mic'?getVoiceGiftOnMicIds():selection==='all_in_party'?getVoiceGiftAllMemberIds():[selection];
  recipientIds=[...new Set(recipientIds)].filter(id=>id&&currentlyInRoom.has(String(id))&&(selection==='all_in_party'||selection==='all_on_mic'||id!==String(user.id)));
  if(selection!=='all_on_mic'&&selection!=='all_in_party'&&!recipientIds.length){await loadVoiceGiftRecipients();toast('សមាជិកនេះបានចេញពី Room ហើយ។ សូមជ្រើសរើសអ្នកដែលនៅក្នុង Room');return}
  if(!recipientIds.length){toast(selection==='all_on_mic'?'មិនមានសមាជិកកំពុងបើក Mic ទេ':'មិនមានអ្នកទទួលក្នុង Party ទេ');return}
  const totalCost=Number(selectedVoiceGift.price)*voiceGiftQuantity*recipientIds.length;
  if(Number(coinBalance||0)<totalCost){toast('💎 មិនគ្រប់គ្រាន់ទេ។ ត្រូវការ '+totalCost.toLocaleString()+' សម្រាប់ '+recipientIds.length+' នាក់');return}
  const button=$('voiceGiftSend');const originalLabel=button.textContent;button.disabled=true;button.textContent='កំពុងផ្ញើ…';button.classList.add('is-sending');let sent=0;
  try{
   let latestBalance=Number(coinBalance||0);
   for(const recipientId of recipientIds){
    const {data,error}=await client.rpc('nan_party_send_gift',{p_room_id:currentVoiceRoomId,p_recipient_id:recipientId,p_gift_id:selectedVoiceGift.id,p_quantity:voiceGiftQuantity});
    if(error)throw error;
    if(!data?.success)throw new Error(data?.message||'ផ្ញើ Gift មិនបាន');
    latestBalance=Number(data.balance);sent++;
    const recipient=voiceGiftRecipients.find(p=>String(p.id)===recipientId);
    const giftPayload={type:'gift_received',gift_id:selectedVoiceGift.id,gift_name:selectedVoiceGift.name,gift_icon:selectedVoiceGift.icon,quantity:voiceGiftQuantity,diamonds_awarded:Number(data.diamonds_awarded||0),sender_name:voiceProfileCache[user.id]?.display_name||user.user_metadata?.display_name||'NAN Friend',recipient_name:recipient?.display_name||'NAN Friend',recipient_id:recipientId};
    showVoiceGiftAnimation(giftPayload);
    try{const publishTask=liveRoom?.localParticipant?.publishData(new TextEncoder().encode(JSON.stringify(giftPayload)),{reliable:true});publishTask?.catch?.(broadcastError=>console.warn('Gift notification broadcast failed',broadcastError));}catch(broadcastError){console.warn('Gift notification broadcast failed',broadcastError)}
   }
   coinBalance=latestBalance;$('voiceGiftBalance').textContent=coinBalance.toLocaleString();
   toast('បានផ្ញើ '+selectedVoiceGift.icon+' '+selectedVoiceGift.name+' ទៅ '+sent+' នាក់');
   voiceGiftQuantity=1;$('voiceGiftQty').textContent='1';closeVoiceGifts();
  }catch(error){toast('ផ្ញើ Gift មិនបាន៖ '+(error.message||String(error))+(sent?' (បានផ្ញើរួច '+sent+' នាក់)':''));try{await loadCoinBalance();}catch(_){}}
  finally{button.disabled=false;button.textContent=originalLabel;button.classList.remove('is-sending')}
 };
 const emojiPicker=$('voiceEmojiPicker');
 if($('voiceEmoji'))if($('voiceEmoji'))$('voiceEmoji').onclick=()=>{emojiPicker.hidden=!emojiPicker.hidden;$('voiceEmoji').setAttribute('aria-expanded',String(!emojiPicker.hidden));};
 emojiPicker.addEventListener('click',e=>{const button=e.target.closest('[data-sticker]');if(!button)return;const sticker=nanPartyStickers.find(item=>item.id===button.dataset.sticker);if(!sticker)return;sendVoiceSticker(sticker);emojiPicker.hidden=true;$('voiceEmoji').setAttribute('aria-expanded','false');});
 if($('voiceRoomItem'))if($('voiceRoomItem'))$('voiceRoomItem').onclick=()=>{const input=$('voiceChatInput');input.value=(input.value||'')+'🎴';input.focus();};
 if($('voiceClose'))if($('voiceClose'))$('voiceClose').onclick=minimizeVoiceRoom;const toggleVoiceMenu=(menuId,buttonId)=>{const menu=$(menuId);const opening=menu.hidden;menu.hidden=!opening;$(buttonId).setAttribute('aria-expanded',String(opening));};if($('voiceMoreTop'))if($('voiceMoreTop'))$('voiceMoreTop').onclick=()=>toggleVoiceMenu('voiceMoreMenu','voiceMoreTop');if($('voiceMore'))if($('voiceMore'))$('voiceMore').onclick=()=>toggleVoiceMenu('voiceMoreMenuBottom','voiceMore');if($('voiceMenuMusicBottom'))$('voiceMenuMusicBottom').onclick=()=>{const menu=$('voiceMoreMenuBottom');if(menu)menu.hidden=true;$('voiceMore').setAttribute('aria-expanded','false');openPartyMusicSheet();};const closeVoiceRules=()=>{$('voiceRulesModal').hidden=true;};
 const closeEditRoom=()=>{$('voiceEditRoomSheet').hidden=true;};
 const openEditRoom=async()=>{
  $('voiceMoreMenu').hidden=true;$('voiceMoreTop').setAttribute('aria-expanded','false');
  if(user?.id!==currentVoiceHostId){toast('មានតែម្ចាស់ Party ប៉ុណ្ណោះអាច Edit Room បាន');return}
  $('voiceEditRoomSheet').hidden=false;
  $('voiceEditRoomId').textContent=String(currentVoiceDisplayId||'—');
  $('voiceEditRoomName').value=$('voiceRoomTitle').textContent||'';
  $('voiceEditRules').value='💜 គោរពសមាជិកទាំងអស់។\n🚫 ហាមជេរប្រមាថ ឬរំខានអ្នកដទៃ។\n🚫 ហាម Spam និងផ្សព្វផ្សាយដោយគ្មានការអនុញ្ញាត។\n🔒 កុំចែករំលែកព័ត៌មានឯកជនរបស់អ្នកដទៃ។\n🤝 សូមរក្សាបរិយាកាសរួសរាយ និងសុវត្ថិភាព។';
  $('voiceEditLevelValue').textContent='Level '+currentVoiceRoomLevel;
  const {data:roomData,error:roomLoadError}=await client.from('rooms').select('title,rules').eq('id',currentVoiceRoomId).maybeSingle();
  if(roomLoadError){toast('ទាញ Party Rules មិនបាន៖ '+roomLoadError.message);return}
  if(roomData){$('voiceEditRoomName').value=roomData.title||$('voiceEditRoomName').value;$('voiceEditRules').value=roomData.rules||$('voiceEditRules').value;}
  $('voiceEditFollowersCount').textContent='…';$('voiceEditFollowersAvatars').innerHTML='';
  const {data:followers,count:followerCount,error}=await client.from('user_follows').select('follower_id',{count:'exact'}).eq('following_id',currentVoiceHostId).limit(8);
  if(error){$('voiceEditFollowersCount').textContent='0';$('voiceEditFollowersAvatars').innerHTML='';return}
  const ids=(followers||[]).map(x=>x.follower_id);
  const {data:profiles}=ids.length?await client.from('profiles').select('id,display_name,avatar_url').in('id',ids):{data:[]};
  $('voiceEditFollowersCount').textContent=String(followerCount??ids.length);
  $('voiceEditFollowersAvatars').innerHTML=(profiles||[]).slice(0,8).map(p=>'<span title="'+escapeVoiceText(p.display_name||'Follower')+'">'+(p.avatar_url?'<img src="'+escapeVoiceText(p.avatar_url)+'" alt="">':escapeVoiceText((p.display_name||'N').slice(0,1)))+'</span>').join('');
 };
 const closeTopPartyMenu=()=>{$('voiceMoreMenu').hidden=true;$('voiceMoreTop').setAttribute('aria-expanded','false');};
  

  if($('voiceMenuInvite'))if($('voiceMenuInvite'))$('voiceMenuInvite').onclick=async()=>{closeTopPartyMenu();const inviteUrl=window.location.origin+window.location.pathname+'?party='+encodeURIComponent(String(currentVoiceDisplayId||currentVoiceRoomId||''));const inviteText='ចូលរួម NANORA Party '+String(currentVoiceDisplayId||'')+' '+inviteUrl;try{if(navigator.share)await navigator.share({title:'NANORA Party',text:inviteText,url:inviteUrl});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(inviteText);toast('បាន Copy Invite Link ហើយ')}else toast('Party ID: '+String(currentVoiceDisplayId||'—'))}catch(e){if(e.name!=='AbortError')toast('Invite មិនបាន សូមសាកម្ដងទៀត')}};
  if($('voiceMenuPartyMode'))if($('voiceMenuPartyMode'))$('voiceMenuPartyMode').onclick=()=>{const active=$('voicePanel').classList.toggle('voice-party-mode-on');$('voiceMenuPartyMode').textContent=active?'🎉 Party Mode: ON':'🎉 Party Mode';closeTopPartyMenu();toast(active?'បានបើក Party Mode':'បានបិទ Party Mode')};
  if($('voiceMenuDecoration'))if($('voiceMenuDecoration'))$('voiceMenuDecoration').onclick=()=>{closeTopPartyMenu();emojiPicker.hidden=false;$('voiceEmoji').setAttribute('aria-expanded','true');};
  if($('voiceMenuBlockAnimation'))if($('voiceMenuBlockAnimation'))$('voiceMenuBlockAnimation').onclick=()=>{voiceAnimationsBlocked=!voiceAnimationsBlocked;$('voiceMenuBlockAnimation').textContent=voiceAnimationsBlocked?'✨ Allow Animation':'🚫 Block Animation';closeTopPartyMenu();toast(voiceAnimationsBlocked?'បានបិទ Animation':'បានបើក Animation')};
  if($('voiceMenuOffMic'))if($('voiceMenuOffMic'))$('voiceMenuOffMic').onclick=async()=>{closeTopPartyMenu();if(!liveRoom){toast('មិនទាន់ភ្ជាប់ Party ទេ');return}try{await liveRoom.localParticipant.setMicrophoneEnabled(true);$('voiceMute').textContent='🎤';$('voiceMute').title='បិទ Mic';$('voiceMute').setAttribute('aria-label','បិទ Mic');updateVoicePeople();toast('បានបើក Mic របស់អ្នកហើយ')}catch(e){toast('បើក Mic មិនបាន៖ '+(e.message||'សូមពិនិត្យ Permission'))}};
  if($('voiceEditRoomTitleButton'))if($('voiceEditRoomTitleButton'))$('voiceEditRoomTitleButton').onclick=openEditRoom;
 if($('voiceMenuLockRoom'))if($('voiceMenuLockRoom'))$('voiceMenuLockRoom').onclick=async()=>{if(!currentVoiceRoomId||!liveRoom||!client||!user)return;const shouldLock=!currentVoiceRoomLocked;const pin=await requestRoomLockPin(shouldLock);if(pin===null)return;const button=$('voiceMenuLockRoom');button.disabled=true;const {error}=await client.rpc('nan_room_set_lock_pin',{target_room_id:currentVoiceRoomId,should_lock:shouldLock,lock_pin:pin});button.disabled=false;if(error){toast('កែស្ថានភាព Room មិនបាន៖ '+error.message);return;}currentVoiceRoomLocked=shouldLock;renderVoiceRoomLockState();$('voiceMoreMenu').hidden=true;$('voiceMoreTop').setAttribute('aria-expanded','false');toast(shouldLock?'🔒 បាន Lock Room · បានរក្សាលេខសម្ងាត់':'🔓 បាន Unlock Room · អាចចូល និងចេញបាន');};
 if($('voiceEditRoomClose'))if($('voiceEditRoomClose'))$('voiceEditRoomClose').onclick=closeEditRoom;
 $('voiceEditRoomSheet').addEventListener('click',e=>{if(e.target===$('voiceEditRoomSheet'))closeEditRoom()});
 if($('voiceEditRoomCopy'))if($('voiceEditRoomCopy'))$('voiceEditRoomCopy').onclick=async()=>{const value=String(currentVoiceDisplayId||'');if(!value||value==='—'){toast('Party ID មិនទាន់មានទេ');return}try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(value);else{const field=document.createElement('textarea');field.value=value;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('copy failed')}toast('Party ID បាន Copy ហើយ')}catch(e){toast('Copy មិនបាន សូមសាកម្ដងទៀត')}};
 if($('voiceEditRulesSend'))if($('voiceEditRulesSend'))$('voiceEditRulesSend').onclick=()=>{const rules=$('voiceEditRules').value.trim();if(!rules){toast('សូមសរសេរ Party Rules ជាមុន');return}const item={type:'rules',event_id:'rules:'+currentVoiceRoomId+':'+Date.now(),text:'📜 PARTY CHAT RULES:\n'+rules,created_at:new Date().toISOString()};addVoiceChatMessage(item);voiceBroadcast(item);closeEditRoom();toast('បានផ្ញើ Party Rules ជាប្រអប់ហើយ');};
 if($('voiceEditLevelView'))$('voiceEditLevelView').onclick=()=>{
  let modal=document.getElementById('voicePartyLevelModal');
  if(!modal){
   modal=document.createElement('div');modal.id='voicePartyLevelModal';
   modal.style.cssText='position:fixed;inset:0;z-index:100005;background:rgba(0,0,0,.58);display:grid;place-items:end center;padding:0;backdrop-filter:blur(4px)';
   modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="voicePartyLevelTitle" style="width:100%;max-width:520px;height:min(88dvh,820px);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;padding:14px 20px calc(24px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;color:#f4f1f5;background:#302b31;border:1px solid rgba(255,255,255,.08);box-shadow:0 -12px 45px rgba(0,0,0,.4)"><div style="width:38px;height:5px;border-radius:9px;background:#d0cdd1;margin:0 auto 30px"></div><header style="display:flex;align-items:center;justify-content:center;position:relative;margin-bottom:38px"><h2 id="voicePartyLevelTitle" style="font-size:21px;margin:0;font-weight:800">Party Level</h2><button id="voicePartyLevelClose" type="button" aria-label="បិទ" style="position:absolute;right:0;width:34px;height:34px;border:0;border-radius:50%;background:transparent;color:#ddd;font-size:25px">×</button></header><div style="text-align:center;margin:0 auto 48px"><div id="voicePartyLevelEmblem" style="width:152px;height:152px;display:grid;place-items:center;margin:auto"><img src="./assets/party-rank-badge.svg" alt="NANORA Rank Badge" style="display:block;width:132px;height:132px;object-fit:contain;filter:drop-shadow(0 5px 8px rgba(255,190,75,.32))"></div></div><section style="margin-bottom:34px"><div style="font-size:15px;color:#d8d4da;margin-bottom:28px">Party Level:</div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13px;color:#c9c5cc;margin-bottom:14px"><b id="voicePartyLevelCurrent" style="font-weight:500">Lv.1</b><span id="voicePartyLevelRemaining" style="text-align:right">Still need 50,000 experience to upgrade</span></div><div style="height:13px;border-radius:20px;background:#927343;overflow:hidden"><div id="voicePartyLevelProgress" style="width:0%;height:100%;border-radius:20px;background:linear-gradient(90deg,#ffdb83,#f3b94d)"></div></div></section><section style="margin-bottom:34px"><div style="font-size:15px;color:#d8d4da;margin-bottom:26px;display:flex;align-items:center;gap:10px">Today&#39;s experience task <span title="បំពេញកិច្ចការដើម្បីទទួល Experience" style="font-size:14px;border:1px solid #c9c5cc;border-radius:50%;width:17px;height:17px;display:inline-grid;place-items:center">?</span></div><div style="font-size:14px;font-weight:700;margin-bottom:13px">5 minutes / 5 experience</div><div style="height:13px;border-radius:20px;background:#927343;overflow:hidden"><div id="voicePartyTimeProgress" style="width:0%;height:100%;background:#ffcf69"></div></div><div style="display:flex;justify-content:space-between;color:#aaa5ad;font-size:12px;margin-top:10px"><span id="voicePartyTimeMine">My contribution:0</span><span id="voicePartyTimeValue">0/4000</span></div><div style="font-size:14px;font-weight:700;margin:29px 0 13px">10 diamonds / 1 experience</div><div style="height:13px;border-radius:20px;background:#927343;overflow:hidden"><div id="voicePartyDiamondProgress" style="width:0%;height:100%;background:#ffcf69"></div></div><div style="display:flex;justify-content:space-between;color:#aaa5ad;font-size:12px;margin-top:10px"><span id="voicePartyDiamondMine">My contribution:0</span><span id="voicePartyDiamondValue">0/36000</span></div></section><section style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:24px"><div style="min-height:150px;background:#2c272e;border-radius:12px;padding:18px 10px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px"><div style="font-size:42px">♙</div><b style="font-size:14px">Number of admins</b><span style="font-size:13px;color:#d2cdd5">- Unlocked -</span></div><div style="min-height:150px;background:#2c272e;border-radius:12px;padding:18px 10px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px"><div style="font-size:42px">✪</div><b style="font-size:14px">Rank badge</b><span style="font-size:13px;color:#d2cdd5">- Unlocked -</span></div><div style="grid-column:1/-1;min-height:132px;background:#2c272e;border-radius:12px;padding:18px 10px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px"><div style="font-size:38px">▱</div><b style="font-size:14px">Room background</b><span style="font-size:13px;color:#d2cdd5">Unlock Lv.6 🔒</span></div></section><p style="text-align:center;color:#aaa5ad;font-size:11px;margin:0">Party Level rewards · NANORA</p></section>';
   document.body.appendChild(modal);
   modal.querySelector('#voicePartyLevelClose').onclick=()=>modal.remove();
   modal.addEventListener('click',event=>{if(event.target===modal)modal.remove()});
  }
  modal.style.display='grid';
  refreshPartyLevel();
 }; if($('voiceEditRoomSubmit'))if($('voiceEditRoomSubmit'))$('voiceEditRoomSubmit').onclick=async()=>{
  const title=$('voiceEditRoomName').value.trim();const rules=$('voiceEditRules').value.trim();
  if(!title){toast('សូមដាក់ Party Name');return}
  const submit=$('voiceEditRoomSubmit');submit.disabled=true;
  const {error}=await client.from('rooms').update({title,rules}).eq('id',currentVoiceRoomId).eq('host_id',user.id);
  submit.disabled=false;
  if(error){toast('រក្សាទុក Party មិនបាន៖ '+error.message);return}
  $('voiceRoomTitle').textContent=title;closeEditRoom();toast('បានរក្សាទុក Party Name និង Rules ហើយ');
  await loadRooms();
 };if($('voiceRulesClose'))if($('voiceRulesClose'))$('voiceRulesClose').onclick=closeVoiceRules;if($('voiceRulesOk'))if($('voiceRulesOk'))$('voiceRulesOk').onclick=closeVoiceRules;$('voiceRulesModal').addEventListener('click',e=>{if(e.target===$('voiceRulesModal'))closeVoiceRules();});const leaveFromMenu=menuId=>{ $(menuId).hidden=true;['voiceMore','voiceMoreTop'].forEach(id=>{const button=$(id);if(button)button.setAttribute('aria-expanded','false');});leaveVoiceRoom(); };if($('voiceMenuLeave'))if($('voiceMenuLeave'))$('voiceMenuLeave').onclick=()=>leaveFromMenu('voiceMoreMenu');if($('voiceMenuLeaveBottom'))if($('voiceMenuLeaveBottom'))$('voiceMenuLeaveBottom').onclick=()=>leaveFromMenu('voiceMoreMenuBottom');
 if($('voiceMute'))if($('voiceMute'))$('voiceMute').onclick=async()=>{if(!liveRoom)return;const enabled=!liveRoom.localParticipant.isMicrophoneEnabled;try{if(enabled&&client&&user&&currentVoiceRoomId){const {data:moderation}=await client.from('room_moderation').select('action').eq('room_id',currentVoiceRoomId).eq('user_id',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();if(moderation?.action==='mute'){toast('Admin បាន Mute Mic របស់អ្នក');return}}await liveRoom.localParticipant.setMicrophoneEnabled(enabled);$('voiceMute').textContent=enabled?'🎤':'🔇';$('voiceMute').title=enabled?'បិទ Mic':'បើក Mic';$('voiceMute').setAttribute('aria-label',$('voiceMute').title);if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();updateVoicePeople();}catch(e){$('voiceStatus').textContent='មិនអាចប្រើ Microphone៖ '+e.message}};
 if($('voiceSound'))if($('voiceSound'))$('voiceSound').onclick=async()=>{voiceSoundMuted=!voiceSoundMuted;document.querySelectorAll('#voiceAudio audio').forEach(audio=>{audio.muted=voiceSoundMuted;if(!voiceSoundMuted){audio.volume=1;audio.play().catch(()=>{});}});if(!voiceSoundMuted&&liveRoom){try{await liveRoom.startAudio();}catch(e){console.warn('Audio playback needs browser permission:',e)}}$('voiceSound').textContent=voiceSoundMuted?'🔇':'🔊';$('voiceSound').title=voiceSoundMuted?'បើកសំឡេង':'បិទសំឡេង';$('voiceSound').setAttribute('aria-label',$('voiceSound').title);};

}
let voiceProfileCache={},voiceRoleCache={},voiceRoleRoomId=null,voiceRoleRefreshTimer=null,voiceSoundMuted=false,voiceAnimationsBlocked=false,voiceGameScore=0,voiceChatHistory=[],voiceWelcomedParticipants=new Set(),voiceSystemEventIds=new Set();
let voicePreviousSpeakers=new Set();
async function loadCoinBalance(){if(!client||!user)return;const {data,error}=await client.from('coin_wallets').select('balance').eq('user_id',user.id).maybeSingle();if(error){if($('voiceCoinBalance'))$('voiceCoinBalance').textContent='កាក់៖ សូម Run SQL';return}coinBalance=Number(data?.balance??100);if($('voiceCoinBalance'))$('voiceCoinBalance').textContent='💰 កាក់របស់អ្នក៖ '+coinBalance.toLocaleString();if($('profileCoinBalance'))$('profileCoinBalance').textContent='💎 '+coinBalance.toLocaleString()+' កាក់';}
async function loadCoinHistory(){const box=$('voiceGameHistory');if(!box||!client||!user)return;const {data,error}=await client.from('coin_game_history').select('multiplier,won,coin_change,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(5);if(error){box.textContent='ប្រវត្តិ៖ សូម Run SQL';return}box.innerHTML=(data||[]).map(x=>'<div class=\"coin-history-row\"><span>'+(x.won?'🏆 ឈ្នះ':'💔 ចាញ់')+' ×'+x.multiplier+'</span><b class=\"'+(x.coin_change>0?'coin-plus':'coin-minus')+'\">'+(x.coin_change>0?'+':'')+x.coin_change+' 💎</b></div>').join('')||'មិនទាន់មានប្រវត្តិល្បែង';}

function requestRoomLockPin(shouldLock){
 return new Promise(resolve=>{
  let overlay=document.getElementById('nanRoomPinOverlay');
  if(overlay)overlay.remove();
  overlay=document.createElement('div');overlay.id='nanRoomPinOverlay';overlay.className='nan-room-pin-overlay';
  overlay.innerHTML='<section class="nan-room-pin-card" role="dialog" aria-modal="true" aria-labelledby="nanRoomPinTitle"><div class="nan-room-pin-glow"></div><button type="button" class="nan-room-pin-close" aria-label="បិទ">×</button><div class="nan-room-pin-icon">🔒</div><div class="nan-room-pin-kicker">NANORA · ROOM SECURITY</div><h2 id="nanRoomPinTitle">'+(shouldLock?'កំណត់លេខសម្ងាត់':'បញ្ចូលលេខសម្ងាត់')+'</h2><p>'+(shouldLock?'បង្កើត PIN 4 ខ្ទង់ ដើម្បីចាក់សោបន្ទប់របស់អ្នក។':'បញ្ចូល PIN 4 ខ្ទង់ ដើម្បីដោះសោបន្ទប់។')+'</p><label class="nan-room-pin-label" for="nanRoomPinInput">លេខសម្ងាត់ 4 ខ្ទង់</label><div class="nan-room-pin-input-wrap"><span>✦</span><input id="nanRoomPinInput" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="4" pattern="[0-9]{4}" placeholder="បញ្ចូលលេខ 4 ខ្ទង់" aria-label="លេខសម្ងាត់ 4 ខ្ទង់"></div><small class="nan-room-pin-hint">សូមបញ្ចូលលេខកូដ 4 ខ្ទង់</small><small class="nan-room-pin-error" role="alert" aria-live="polite" hidden>សូមបញ្ចូលលេខកូដ 4 ខ្ទង់</small><div class="nan-room-pin-actions"><button type="button" class="nan-room-pin-cancel">បោះបង់</button><button type="button" class="nan-room-pin-confirm">'+(shouldLock?'🔒 Lock Room':'🔓 Unlock Room')+'</button></div></section>';
  document.body.appendChild(overlay);
  const input=overlay.querySelector('#nanRoomPinInput'),finish=value=>{overlay.remove();resolve(value)};
  const errorText=overlay.querySelector('.nan-room-pin-error');const submit=()=>{const pin=input.value.trim();if(!/^\d{4}$/.test(pin)){errorText.hidden=false;input.setAttribute('aria-invalid','true');input.focus();return}finish(pin)};
  input.addEventListener('input',()=>{input.value=input.value.replace(/\D/g,'').slice(0,4);errorText.hidden=true;input.removeAttribute('aria-invalid')});
  overlay.querySelector('.nan-room-pin-close').onclick=()=>finish(null);
  overlay.querySelector('.nan-room-pin-cancel').onclick=()=>finish(null);
  overlay.querySelector('.nan-room-pin-confirm').onclick=submit;
  input.addEventListener('keydown',e=>{if(e.key==='Enter')submit();if(e.key==='Escape')finish(null)});
  overlay.addEventListener('click',e=>{if(e.target===overlay)finish(null)});
  setTimeout(()=>input.focus(),80);
 });
}
function renderVoiceRoomLockState(){const indicator=$('voiceRoomLockIndicator');if(indicator){indicator.hidden=!currentVoiceRoomLocked;indicator.textContent='🔒 LOCKED';}const label=$('voiceMenuLockRoom');if(label)label.textContent=currentVoiceRoomLocked?'🔓 Unlock Room':'🔒 Lock Room';const leaveButtons=[$('voiceMenuLeave'),$('voiceMenuLeaveBottom')].filter(Boolean);leaveButtons.forEach(button=>{button.disabled=false;button.title=currentVoiceRoomLocked?'🔒 ROOM LOCKED':'ចាកចេញពី Room';});}
function voiceBroadcast(payload){if(!liveRoom)return;try{const bytes=new TextEncoder().encode(JSON.stringify(payload));liveRoom.localParticipant.publishData(bytes,{reliable:true,topic:'nan-party'}).catch(e=>console.warn('Voice data send failed',e));}catch(e){console.warn('Voice data error',e)}}
function showVoiceSticker(userId,sticker){
 const seat=[...document.querySelectorAll('#voicePeople .voice-person')].find(el=>el.dataset.voiceUser===String(userId));
 if(!seat)return;
 const avatar=seat.querySelector('.voice-person-avatar');if(!avatar)return;
 const old=avatar.querySelector('.voice-sticker-burst');if(old)old.remove();
 const item=typeof sticker==='string'?{icon:sticker,label:''}:(sticker||{icon:'✨',label:''});
 const burst=document.createElement('span');
 burst.className='voice-sticker-burst voice-sticker-full-profile sticker-'+String(item.id||'default').replace(/[^a-z0-9_-]/gi,'');
 burst.setAttribute('aria-label',item.label||'Party sticker');
 const art=document.createElement('span');art.className='voice-sticker-burst-art';
 art.innerHTML='<svg class="nan-deer-avatar-sticker" viewBox="0 0 100 100" role="img" aria-label="តុក្កតាសត្វក្តាន់កំពុងសើច"><defs><linearGradient id="deerFace" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe6a2"/><stop offset="1" stop-color="#d99a48"/></linearGradient></defs><path d="M27 35 Q14 22 19 9 Q22 20 29 22 Q25 10 31 3 Q34 18 38 22 M68 35 Q83 22 78 9 Q75 20 68 22 Q72 10 66 3 Q63 18 59 22" fill="none" stroke="#9a6734" stroke-width="5" stroke-linecap="round"/><path d="M18 41 Q5 31 8 18 L24 29 M82 41 Q95 31 92 18 L76 29" fill="#e9a0a0" stroke="#9a6734" stroke-width="3"/><g class="deer-arms"><path d="M24 67 Q10 57 8 38" fill="none" stroke="#ffe0a0" stroke-width="12" stroke-linecap="round"/><path d="M76 67 Q90 54 88 30" fill="none" stroke="#ffe0a0" stroke-width="12" stroke-linecap="round"/><path d="M7 40 L3 17" stroke="#8df06b" stroke-width="7" stroke-linecap="round"/><path d="M89 32 L96 8" stroke="#8df06b" stroke-width="7" stroke-linecap="round"/></g><ellipse cx="50" cy="55" rx="34" ry="38" fill="url(#deerFace)" stroke="#9a6734" stroke-width="2.5"/><path d="M19 43 Q50 27 81 43 L78 53 Q50 45 22 53Z" fill="#211b25"/><path d="M23 44 L43 43 L45 55 L27 55Z M55 43 L77 44 L73 55 L56 55Z" fill="#080a13" stroke="#111" stroke-width="2"/><path d="M28 46 l7 5 M61 46 l7 5" stroke="#e8bd4e" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="50" cy="65" rx="5" ry="3.5" fill="#39251d"/><path d="M37 72 Q50 89 64 72 Q52 78 37 72" fill="#6c211d"/><path d="M43 74 Q51 79 59 74" fill="none" stroke="#ff6d8c" stroke-width="4" stroke-linecap="round"/><path d="M38 93 Q50 85 63 93 L67 100 L33 100Z" fill="#48a8e9"/><circle cx="31" cy="65" r="4" fill="#f48c82" opacity=".8"/><circle cx="69" cy="65" r="4" fill="#f48c82" opacity=".8"/></svg>';
 burst.appendChild(art);
 avatar.appendChild(burst);
 setTimeout(()=>{if(burst.isConnected)burst.remove()},3000);
}
function sendVoiceSticker(sticker){
 if(!liveRoom||!liveRoom.localParticipant)return;
 const userId=liveRoom.localParticipant.identity;
 showVoiceSticker(userId,sticker);
 try{const bytes=new TextEncoder().encode(JSON.stringify({type:'sticker',emoji:sticker,user_id:userId}));liveRoom.localParticipant.publishData(bytes,{reliable:true,topic:'nan-party'}).catch(e=>console.warn('Sticker send failed',e));}catch(e){console.warn('Sticker send error',e)}
}
function addVoiceChatMessage(item){if(!item)return;const signature=item.type==='chat'?[item.user_id||'',item.created_at||'',item.text||''].join('|'):item.event_id;if(signature&&voiceChatHistory.some(message=>message.type===item.type&&(item.type==='chat'?[message.user_id||'',message.created_at||'',message.text||''].join('|'):message.event_id)===signature))return;voiceChatHistory.push(item);renderVoiceChat();}
function renderVoiceChat(){
 const box=$('voiceChatMessages');if(!box)return;
 box.innerHTML=voiceChatHistory.map(item=>{
  if(item.type==='rules'){const lines=String(item.text||'').split('\n');const heading=(lines.shift()||'PARTY CHAT RULES').replace(/:$/,'');return '<div class="voice-chat-line voice-chat-system voice-chat-rules"><div class="voice-chat-rules-heading"><span class="voice-chat-rules-icon">📜</span><div><b class="voice-chat-rules-title">'+escapeVoiceText(heading)+'</b><small>សូមអានមុនចាប់ផ្ដើមជជែក</small></div><button class="voice-chat-rules-edit" type="button" aria-label="Edit Party Rules" title="Edit Party Rules" onclick="document.getElementById(\'voiceMenuEditRoom\').click()">↗</button></div><div class="voice-chat-rules-body">'+lines.filter(Boolean).map((line,index)=>'<div class="voice-chat-rules-item"><span class="voice-chat-rules-dot">'+(index+1)+'</span><span>'+escapeVoiceText(line.replace(/^[💜🚫🔒🤝]\s*/,''))+'</span></div>').join('')+'</div><div class="voice-chat-rules-footer">💜 អរគុណដែលជួយរក្សា Room ឱ្យមានភាពរីករាយ និងសុវត្ថិភាព</div></div>'}
  if(item.type==='welcome')return '<div class="voice-chat-line voice-chat-system voice-chat-welcome"><span class="voice-chat-welcome-icon">💜</span><span class="voice-chat-text">'+escapeVoiceText(item.text)+'</span></div>';
  if(item.type==='moderation')return '<div class="voice-chat-line voice-chat-system voice-chat-moderation"><span class="voice-chat-welcome-icon">🛡️</span><span class="voice-chat-text">'+escapeVoiceText(item.text)+'</span></div>';
  const own=!!(user?.id&&item.user_id===user.id),name=escapeVoiceText(item.name||'NAN Friend');
  const profile=voiceProfileCache[String(item.user_id||'')]||{},initial=escapeVoiceText((item.name||'N').trim().slice(0,1).toUpperCase()),rawAvatar=item.avatarUrl||item.avatar_url||profile.avatar_url||'',avatarUrl=rawAvatar?escapeVoiceText(rawAvatar):'';
  const avatar=avatarUrl?'<img src="'+avatarUrl+'" alt="" loading="lazy" onerror="this.remove()">':initial;
  const date=item.created_at?new Date(item.created_at):null,time=date&&!Number.isNaN(date.getTime())?date.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'';
  return '<div class="voice-chat-line '+(own?'is-own':'')+'"><span class="voice-chat-avatar">'+avatar+'</span><div class="voice-chat-copy"><div class="voice-chat-meta"><b class="voice-chat-name">'+name+'</b>'+(time?'<time>'+time+'</time>':'')+'</div><span class="voice-chat-text voice-chat-bubble">'+escapeVoiceText(item.text)+'</span></div></div>';
 }).join('');
 box.scrollTop=box.scrollHeight;
}
async function sendVoiceChatMessage(event){event.preventDefault();const input=$('voiceChatInput'),value=input?.value.trim();if(!value||!liveRoom)return;const profile=voiceProfileCache[liveRoom.localParticipant.identity]||{};const item={type:'chat',user_id:user?.id||null,name:profile.display_name||user?.user_metadata?.display_name||'អ្នក',avatar:(profile.display_name||'អ្នក').slice(0,1).toUpperCase(),avatarUrl:profile.avatar_url||null,text:value,created_at:new Date().toISOString()};addVoiceChatMessage(item);voiceBroadcast(item);input.value=''}
async function playVoiceGame(multiplier){if(!liveRoom||!user||!client)return;const buttons=document.querySelectorAll('[data-voice-game]');buttons.forEach(b=>b.disabled=true);try{const {data,error}=await client.rpc('nan_party_play_coin_game',{p_multiplier:multiplier,p_room_id:currentVoiceRoomId});if(error)throw error;coinBalance=Number(data.balance);if($('voiceCoinBalance'))$('voiceCoinBalance').textContent='💰 កាក់របស់អ្នក៖ '+coinBalance.toLocaleString();if($('profileCoinBalance'))$('profileCoinBalance').textContent='💎 '+coinBalance.toLocaleString()+' កាក់';const item={type:'coin_game',user_id:data.user_id,name:data.display_name||'NAN Friend',avatar:(data.display_name||'N').slice(0,1).toUpperCase(),avatarUrl:data.avatar_url||null,points:data.coin_change,total:data.balance,multiplier:data.multiplier,won:data.won};showVoiceWinner(item);voiceBroadcast(item);await loadCoinHistory()}catch(e){toast('លេងមិនបាន៖ '+(e.message||String(e)))}finally{buttons.forEach(b=>b.disabled=false)}}
function showVoiceWinner(item){
 const box=$('voiceWinner');if(!box)return;
 const won=item.won!==false,amount=Number(item.points||0),name=escapeVoiceText(item.name||'អ្នកលេង');
 const avatar=item.avatarUrl?'<img src="'+escapeVoiceText(item.avatarUrl)+'" alt="">':escapeVoiceText(item.avatar||'N');
 box.classList.remove('winner-win','winner-loss');box.classList.add(won?'winner-win':'winner-loss');
 box.innerHTML='<div class="voice-winner-avatar">'+avatar+'</div><div class="voice-winner-copy"><b>'+(won?'🏆 ឈ្នះ':'💔 ចាញ់')+' · '+name+'</b><strong class="'+(amount>=0?'coin-plus':'coin-minus')+'">'+(amount>0?'+':'')+amount+' 💎</strong><small>×'+Number(item.multiplier||0)+' · សមតុល្យ '+Number(item.total||0)+' 💎</small></div>';
 const feed=$('voiceGameFeed');if(feed){
  const card=document.createElement('div');card.className='voice-game-result '+(won?'result-win':'result-loss');
  card.innerHTML='<div class="voice-result-avatar">'+avatar+'</div><div class="voice-result-info"><b>'+name+'</b><small>'+(won?'🏆 ឈ្នះ':'💔 ចាញ់')+' ×'+Number(item.multiplier||0)+'</small></div><strong>'+(amount>0?'+':'')+amount+' 💎</strong>';
  feed.prepend(card);while(feed.children.length>5)feed.lastElementChild.remove();
 }
}
async function broadcastVoiceSeatSnapshot(){if(!liveRoom||!liveRoom.localParticipant||String(user?.id)!==String(currentVoiceHostId))return;const item={type:'seat_snapshot',seats:[...voiceSeatAssignments.entries()].map(([user_id,seat_index])=>({user_id,seat_index}))};try{await liveRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(item)),{reliable:true});}catch(e){console.warn('Seat snapshot broadcast failed',e)}}
async function requestVoiceSeatSnapshot(){if(!liveRoom||!liveRoom.localParticipant)return;try{await liveRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:'seat_request'})),{reliable:true});}catch(e){console.warn('Seat snapshot request failed',e)}}
async function broadcastVoiceSeat(){if(!liveRoom||!liveRoom.localParticipant)throw new Error('មិនទាន់ភ្ជាប់ Party Room');const item={type:'seat_move',user_id:liveRoom.localParticipant.identity,seat_index:myVoiceSeatIndex};try{await liveRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(item)),{reliable:true});return true;}catch(e){console.warn('Seat position request failed',e);throw e}}
async function updateVoicePeopleNow(){
 if(!liveRoom)return;
 const people=[{id:liveRoom.localParticipant.identity,local:true,participant:liveRoom.localParticipant},...Array.from(liveRoom.remoteParticipants.values()).map(p=>({id:p.identity,local:false,participant:p}))];if($('voiceMemberCount'))$('voiceMemberCount').textContent=String(people.length);
 const ids=[...new Set(people.map(p=>p.id).filter(Boolean))];
 const missing=ids.filter(id=>!voiceProfileCache[id]);
 if(missing.length&&client){
  const {data,error}=await client.from('profiles').select('id,display_name,avatar_url').in('id',missing);
  if(!error){
   (data||[]).forEach(p=>{voiceProfileCache[String(p.id)]=p});
   missing.forEach(id=>{if(!voiceProfileCache[String(id)])voiceProfileCache[String(id)]={display_name:'NAN Friend',avatar_url:null}});
  }else{
   console.warn('Party chat profile lookup failed; will retry:',error);
  }
 }
 if(!liveRoom)return;
 if(voiceRoleRoomId!==currentVoiceRoomId){voiceRoleCache={};voiceRoleRoomId=currentVoiceRoomId}
 const roleMissing=ids.filter(id=>!Object.prototype.hasOwnProperty.call(voiceRoleCache,id));
 if(roleMissing.length&&client&&currentVoiceRoomId){
  const {data:roles,error:roleError}=await client.rpc('nan_room_member_roles',{target_room_id:currentVoiceRoomId,member_ids:roleMissing});
  if(!roleError)(roles||[]).forEach(row=>{voiceRoleCache[row.user_id]=row.role});
  roleMissing.forEach(id=>{if(!Object.prototype.hasOwnProperty.call(voiceRoleCache,id))voiceRoleCache[id]='member'});
 }
 if(!liveRoom)return;
 const seatLimit=voiceSeatLimit();
 const activePeople=[...people].sort((a,b)=>String(a.id).localeCompare(String(b.id))).slice(0,seatLimit);
 const activeIds=new Set(activePeople.map(p=>String(p.id)));
 for(const id of voiceSeatAssignments.keys())if(!activeIds.has(String(id)))voiceSeatAssignments.delete(id);
 const occupiedSeats=new Set([...voiceSeatAssignments.values()].filter(index=>Number.isInteger(index)&&index>=0&&index<seatLimit));
 if(String(user?.id)===String(currentVoiceHostId)){
  // New arrivals wait below the seats until they press Join.
 }
 const localPerson=people.find(p=>p.local);
 if(localPerson&&voiceSeatAssignments.has(localPerson.id))myVoiceSeatIndex=voiceSeatAssignments.get(localPerson.id);
 const seatPeople=Array(seatLimit).fill(null);
 activePeople.forEach(person=>{const index=voiceSeatAssignments.get(person.id);if(Number.isInteger(index)&&index>=0&&index<seatLimit&&!seatPeople[index])seatPeople[index]=person;});
 const speakerLevels=new Map((liveRoom.activeSpeakers||[]).map(p=>[p.identity,Math.max(0,Math.min(1,Number(p.audioLevel)||0))]));
 const seatsHtml=seatPeople.map((p,index)=>{
  if(!p)return '<button type="button" class="voice-person empty-seat" data-empty-seat="'+index+'" aria-label="ជ្រើសរើសកៅអីនេះ"><span class="empty-seat-icon">🪑</span><b>Join</b></button>';
  const profile=voiceProfileCache[p.id]||{};
  const name=profile.display_name||(p.local?(user?.user_metadata?.display_name||'អ្នក (បង)'):'មិត្តភក្តិ');
  const avatar=profile.avatar_url?'<img src="'+escapeVoiceText(profile.avatar_url)+'" alt="">':escapeVoiceText(name.slice(0,1).toUpperCase());
  const micPublication=p.local?null:[...(p.participant?.audioTrackPublications?.values?.()||[])].find(pub=>pub.source==='microphone');
  const micOff=p.local?!liveRoom.localParticipant.isMicrophoneEnabled:!!micPublication?.isMuted;
  const micBadge=micOff?'<span class="voice-mic-status is-muted" title="Mic Off" aria-label="Mic Off"><img src="https://cdn-icons-png.flaticon.com/512/9258/9258220.png" alt=""></span>':'<span class="voice-mic-status" title="Mic On" aria-label="Mic On"><img src="https://cdn-icons-png.flaticon.com/512/7175/7175253.png" alt=""></span>';
  const role=voiceRoleCache[p.id]||'member';
  const roleLabel=role==='owner'?'👑 OWNER':role==='admin'?'🛡️ ADMIN':'💜 MEMBER';
  const roleClass=role==='owner'?'voice-role-owner':role==='admin'?'voice-role-admin':'voice-role-member';
  const speaking=speakerLevels.has(p.id);
  const level=speaking?Math.max(0,Math.min(1,speakerLevels.get(p.id)||0)):0;
  const glowStyle=speaking?' style="--voice-level:'+level.toFixed(2)+';border-color:#65f0a0;box-shadow:0 0 0 '+(3+level*8).toFixed(1)+'px rgba(101,240,160,'+(0.12+level*0.16).toFixed(2)+'),0 0 '+(14+level*28).toFixed(1)+'px rgba(101,240,160,'+(0.35+level*0.45).toFixed(2)+')"':'';
  return '<div class="voice-person occupied '+roleClass+(speaking?' speaking':'')+'" data-voice-user="'+escapeVoiceText(p.id)+'"><div class="voice-person-avatar"'+glowStyle+'>'+avatar+'</div>'+micBadge+'<b>'+escapeVoiceText(name)+'</b><small class="voice-role-badge '+roleClass+'">'+roleLabel+'</small></div>';
 });
 if($('voiceSeatLevel'))$('voiceSeatLevel').textContent='ROOM LEVEL '+currentVoiceRoomLevel+' · '+seatLimit+' កៅអី';
 const waitingPeople=activePeople.filter(person=>!voiceSeatAssignments.has(String(person.id)));
 const waitingHtml=waitingPeople.length?'<div class="voice-waiting-list"><div class="voice-waiting-title">អ្នកចូលរួម · ចុច Join ដើម្បីឡើងកៅអី</div><div class="voice-waiting-members">'+waitingPeople.map(person=>{const profile=voiceProfileCache[person.id]||{};const name=profile.display_name||(person.local?(user?.user_metadata?.display_name||'អ្នក (បង)'):'មិត្តភក្តិ');const avatar=profile.avatar_url?'<img src="'+escapeVoiceText(profile.avatar_url)+'" alt="">':escapeVoiceText(name.slice(0,1).toUpperCase());const joinButton=person.local?'<button type="button" class="voice-waiting-join" data-join-voice-seat>Join</button>':'<small class="voice-waiting-wait">រង់ចាំ</small>';return '<div class="voice-waiting-member"><span class="voice-waiting-avatar">'+avatar+'</span><span class="voice-waiting-name">'+escapeVoiceText(name)+'</span>'+joinButton+'</div>';}).join('')+'</div></div>':'';
 $('voicePeople').innerHTML=seatsHtml.join('')+waitingHtml;
 $('voicePeople').querySelectorAll('.voice-person.occupied[data-voice-user]').forEach(seat=>{
  seat.style.cursor='pointer';
  seat.setAttribute('role','button');
  seat.setAttribute('tabindex','0');
  seat.setAttribute('aria-label','មើល Profile '+(voiceProfileCache[seat.dataset.voiceUser]?.display_name||'សមាជិក'));
  seat.addEventListener('click',async event=>{
   event.preventDefault();event.stopPropagation();
   const profileUserId=seat.dataset.voiceUser;
   if(profileUserId)await openCommunityProfile(profileUserId);
  },true);
  seat.addEventListener('keydown',async event=>{
   if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();const profileUserId=seat.dataset.voiceUser;if(profileUserId)await openCommunityProfile(profileUserId);}
  });
 });
 const requestSeat=async next=>{
  if(!Number.isInteger(next)||next<0||next>=seatLimit)return;
  if(String(user?.id)===String(currentVoiceHostId)){
   const occupiedBy=[...voiceSeatAssignments.entries()].find(([id,index])=>id!==String(user.id)&&index===next);
   if(occupiedBy){toast('កៅអីនេះមានអ្នកអង្គុយហើយ');return;}
   voiceSeatAssignments.set(String(user.id),next);myVoiceSeatIndex=next;
   await broadcastVoiceSeatSnapshot();await updateVoicePeople();toast('បានឡើងអង្គុយលើកៅអីហើយ 🪑');return;
  }
  myVoiceSeatIndex=next;
  try{await broadcastVoiceSeat();toast('បានស្នើសុំកៅអីហើយ កំពុងរង់ចាំម្ចាស់ Room បញ្ជាក់...');}
  catch(error){toast('ស្នើសុំកៅអីមិនបាន៖ '+(error?.message||'សូមសាកម្ដងទៀត'));}
 };
 $('voicePeople').querySelectorAll('[data-empty-seat]').forEach(seat=>seat.addEventListener('click',async event=>{event.preventDefault();event.stopPropagation();seat.disabled=true;try{await requestSeat(Number(seat.dataset.emptySeat));}finally{if(seat.isConnected)seat.disabled=false;}}));
 $('voicePeople').querySelectorAll('[data-join-voice-seat]').forEach(button=>button.addEventListener('click',async event=>{event.preventDefault();event.stopPropagation();button.disabled=true;button.textContent='...';try{await requestVoiceSeatSnapshot();toast('កំពុងស្នើសុំឡើងកៅអី...');}catch(error){toast('ស្នើសុំកៅអីមិនបាន៖ '+(error?.message||'សូមសាកម្ដងទៀត'));}finally{setTimeout(()=>{if(button.isConnected){button.disabled=false;button.textContent='Join'}},1200);}}));
}
let voicePeopleUpdatePromise=null,voicePeopleUpdateAgain=false,voiceSpeakerRenderFrame=0;
async function updateVoicePeople(){
 if(voicePeopleUpdatePromise){voicePeopleUpdateAgain=true;return voicePeopleUpdatePromise;}
 voicePeopleUpdatePromise=(async()=>{do{voicePeopleUpdateAgain=false;await updateVoicePeopleNow();}while(voicePeopleUpdateAgain&&liveRoom)})();
 try{return await voicePeopleUpdatePromise}finally{voicePeopleUpdatePromise=null}
}
function escapeVoiceText(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

let nanoraRoomMusicChannel=null,nanoraRoomMusicPlayer=null,nanoraRoomAudioPlayer=null,nanoraRoomMusicState=null,nanoraRoomMusicRoomId=null,nanoraRoomMusicApiPromise=null;
function isCurrentVoiceUserSeated(){const localId=String(liveRoom?.localParticipant?.identity||'');const ids=[user?.id,localId].filter(Boolean).map(String);if(ids.some(id=>voiceSeatAssignments.has(id)))return true;const people=$('voicePeople');if(localId&&people&&[...people.querySelectorAll('.voice-person.occupied[data-voice-user]')].some(el=>el.dataset.voiceUser===localId))return true;return false;}

function loadNanoraYouTubeApi(){
 if(window.YT?.Player)return Promise.resolve(window.YT);if(nanoraRoomMusicApiPromise)return nanoraRoomMusicApiPromise;
 nanoraRoomMusicApiPromise=new Promise((resolve,reject)=>{const finish=()=>{if(window.YT?.Player){clearInterval(poll);resolve(window.YT)}};const poll=setInterval(finish,100);const oldReady=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{oldReady?.()}catch(e){}finish()};if(!document.querySelector('script[data-nanora-youtube-api]')){const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.dataset.nanoraYoutubeApi='1';script.onerror=()=>{clearInterval(poll);reject(new Error('YouTube Player API មិនអាចភ្ជាប់បាន'))};document.head.appendChild(script)}setTimeout(()=>{if(!window.YT?.Player){clearInterval(poll);reject(new Error('YouTube Player API មិនឆ្លើយតប'))}},12000)});return nanoraRoomMusicApiPromise;
}
function nanoraYouTubeId(raw){let id='';try{const candidate=/^[A-Za-z0-9_-]{11}$/.test(raw)?raw:/^https?:\/\//i.test(raw)?raw:'https://'+raw;const u=new URL(candidate);const host=u.hostname.toLowerCase().replace(/^www\./,'');if(host==='youtu.be')id=u.pathname.split('/').filter(Boolean)[0]||'';else if(['youtube.com','m.youtube.com','music.youtube.com'].includes(host)){id=u.searchParams.get('v')||'';if(!id){const p=u.pathname.split('/').filter(Boolean);if(['shorts','embed','live'].includes(p[0]))id=p[1]||''}}}catch(e){}return /^[A-Za-z0-9_-]{11}$/.test(id)?id:''}
function nanoraMusicPosition(st){const base=Math.max(0,Number(st?.position_seconds)||0);if(st?.is_playing&&st?.started_at){const elapsed=(Date.now()-Date.parse(st.started_at))/1000;return base+Math.max(0,Number.isFinite(elapsed)?elapsed:0)}return base}
async function applyNanoraRoomMusic(st){
 nanoraRoomMusicState=st||null;const title=$('voiceMusicTitle'),status=$('voiceMusicStatus'),play=$('voiceMusicPlay'),pause=$('voiceMusicPause');
 if(st?.audio_url){
  if(nanoraRoomMusicPlayer){try{nanoraRoomMusicPlayer.destroy()}catch(e){}nanoraRoomMusicPlayer=null}
  if(title)title.textContent=st.title||'MP3 Music';if(status)status.textContent=st.is_playing?'🎵 កំពុងចាក់ MP3 ជាមួយគ្នា':'⏸️ បានផ្អាក';
  const owner=String(user?.id)===String(currentVoiceHostId);if(play)play.disabled=!owner||!!st.is_playing;if(pause)pause.disabled=!owner||!st.is_playing;
  if(!nanoraRoomAudioPlayer){nanoraRoomAudioPlayer=new Audio();nanoraRoomAudioPlayer.preload='auto';nanoraRoomAudioPlayer.addEventListener('timeupdate',()=>updatePartyMusicPlayerUI());nanoraRoomAudioPlayer.addEventListener('loadedmetadata',()=>updatePartyMusicPlayerUI());nanoraRoomAudioPlayer.addEventListener('ended',()=>{if(String(user?.id)===String(currentVoiceHostId))saveNanoraRoomMusic({is_playing:false,position_seconds:0,started_at:null})})}
  if(nanoraRoomAudioPlayer.src!==st.audio_url){nanoraRoomAudioPlayer.pause();nanoraRoomAudioPlayer.src=st.audio_url;nanoraRoomAudioPlayer.load()}
  const target=nanoraMusicPosition(st);if(Math.abs((nanoraRoomAudioPlayer.currentTime||0)-target)>2){try{nanoraRoomAudioPlayer.currentTime=target}catch(e){}}
  if(st.is_playing){const p=nanoraRoomAudioPlayer.play();if(p?.catch)p.catch(()=>{if(status)status.textContent='ចុច 🔊 ស្តាប់តន្ត្រី ដើម្បីអនុញ្ញាតសំឡេង'})}else nanoraRoomAudioPlayer.pause();
  return;
 }
 if(nanoraRoomAudioPlayer){nanoraRoomAudioPlayer.pause();nanoraRoomAudioPlayer.removeAttribute('src');nanoraRoomAudioPlayer.load()}
 if(!st?.video_id){if(title)title.textContent='មិនទាន់មានបទចម្រៀង';if(status)status.textContent='ម្ចាស់ Room អាចបញ្ចូល Link YouTube ដើម្បីចាក់ជាមួយគ្នា';if(play)play.disabled=true;if(pause)pause.disabled=true;return}
 if(title)title.textContent=st.title||'YouTube Music';if(status)status.textContent=st.is_playing?'🎵 កំពុងចាក់ជាមួយគ្នា':'⏸️ បានផ្អាក';
 const owner=String(user?.id)===String(currentVoiceHostId);if(play)play.disabled=!owner||!!st.is_playing;if(pause)pause.disabled=!owner||!st.is_playing;
 try{const YT=await loadNanoraYouTubeApi();if(!document.getElementById('voiceMusicPlayer'))return;const target=nanoraMusicPosition(st),currentId=nanoraRoomMusicPlayer?.getVideoData?.()?.video_id||'';
  if(!nanoraRoomMusicPlayer||typeof nanoraRoomMusicPlayer.loadVideoById!=='function'){nanoraRoomMusicPlayer=new YT.Player('voiceMusicPlayer',{width:'100%',height:'150',videoId:st.video_id,playerVars:{autoplay:st.is_playing?1:0,controls:0,playsinline:1,rel:0,iv_load_policy:3},events:{onReady:e=>{const latest=nanoraRoomMusicState||st,pos=nanoraMusicPosition(latest);e.target.seekTo(pos,true);if(latest.is_playing)e.target.playVideo();else e.target.pauseVideo();updatePartyMusicPlayerUI()},onStateChange:()=>updatePartyMusicPlayerUI(),onError:()=>{if($('voiceMusicStatus'))$('voiceMusicStatus').textContent='YouTube មិនអនុញ្ញាតឱ្យចាក់បទនេះទេ'}}})}
  else if(currentId!==st.video_id){if(st.is_playing)nanoraRoomMusicPlayer.loadVideoById({videoId:st.video_id,startSeconds:target});else nanoraRoomMusicPlayer.cueVideoById({videoId:st.video_id,startSeconds:target})}
  else if(st.is_playing){nanoraRoomMusicPlayer.seekTo(target,true);nanoraRoomMusicPlayer.playVideo()}else{nanoraRoomMusicPlayer.seekTo(target,true);nanoraRoomMusicPlayer.pauseVideo()}
 }catch(e){if(status)status.textContent='ភ្ជាប់ YouTube មិនបាន៖ '+(e.message||'សូមសាកម្ដងទៀត')}
}
async function saveNanoraRoomMusic(patch){if(!client||!user||!nanoraRoomMusicRoomId)throw new Error('មិនទាន់ភ្ជាប់ Party Room');const {error}=await client.from('room_music_state').upsert({room_id:nanoraRoomMusicRoomId,updated_by:user.id,updated_at:new Date().toISOString(),...patch},{onConflict:'room_id'});if(error)throw error;const {data,error:readError}=await client.from('room_music_state').select('*').eq('room_id',nanoraRoomMusicRoomId).maybeSingle();if(readError)throw readError;if(!data)throw new Error('រក្សាទុកបាន ប៉ុន្តែមិនអាចទាញ Playlist ត្រឡប់មកវិញបាន');await applyNanoraRoomMusic(data);return data}
async function startNanoraRoomMusic(roomId){
 await stopNanoraRoomMusic();if(!client||!user||!roomId)return;nanoraRoomMusicRoomId=String(roomId);
 const {data,error}=await client.from('room_music_state').select('*').eq('room_id',roomId).maybeSingle();if(error){if($('voiceMusicStatus'))$('voiceMusicStatus').textContent='មិនអាចទាញទិន្នន័យតន្ត្រី៖ '+error.message;return}await applyNanoraRoomMusic(data);
 nanoraRoomMusicChannel=client.channel('nanora-room-music-'+roomId).on('postgres_changes',{event:'*',schema:'public',table:'room_music_state',filter:'room_id=eq.'+roomId},p=>{if(String(nanoraRoomMusicRoomId)===String(roomId))applyNanoraRoomMusic(p.eventType==='DELETE'?null:p.new)}).subscribe(st=>{if(st==='CHANNEL_ERROR'&&$('voiceMusicStatus'))$('voiceMusicStatus').textContent='Realtime តន្ត្រីមានបញ្ហា · សូម Reload Room'});
 const controls=$('voiceMusicOwnerControls');if(controls)controls.hidden=!isCurrentVoiceUserSeated();
 const musicTabs=[...document.querySelectorAll('[data-music-tab]')];const showMusicTab=tab=>{musicTabs.forEach(b=>{const active=b.dataset.musicTab===tab;b.style.color=active?'#fff':'#aaa6b1';b.style.borderBottomColor=active?'#a46aff':'transparent'});['cloud','playlist','add'].forEach(name=>{const el=$('voiceMusicPanel'+name[0].toUpperCase()+name.slice(1));if(el)el.hidden=name!==tab})};musicTabs.forEach(b=>{if(!b.dataset.bound){b.dataset.bound='1';b.onclick=()=>showMusicTab(b.dataset.musicTab)}});showMusicTab('playlist');
 const renderPlaylist=()=>{const st=nanoraRoomMusicState,list=$('voiceMusicPlaylistItems'),empty=$('voiceMusicEmptyIcon'),label=$('voiceMusicEmptyText');if(!list)return;const q=($('voiceMusicPlaylistSearch')?.value||'').trim().toLowerCase();const has=!!st?.video_id&&String(st.title||'').toLowerCase().includes(q);if(empty)empty.hidden=has;if(label)label.hidden=has;list.innerHTML=has?'<div style="display:flex;align-items:center;gap:10px;text-align:left;padding:12px;border-radius:12px;background:#2a272f;color:#e8bd4e"><span style="font-size:24px">🎵</span><span style="flex:1"><b>'+escapeVoiceText(st.title||'YouTube Music')+'</b><small style="display:block;color:#aaa">Party shared playlist</small></span><span>♫</span></div>':''};
 renderPlaylist();if($('voiceMusicPlaylistSearch')&&!$('voiceMusicPlaylistSearch').dataset.bound){$('voiceMusicPlaylistSearch').dataset.bound='1';$('voiceMusicPlaylistSearch').addEventListener('input',renderPlaylist)}
 if($('voiceMusicCloudSearch')&&!$('voiceMusicCloudSearch').dataset.bound){$('voiceMusicCloudSearch').dataset.bound='1';$('voiceMusicCloudSearch').addEventListener('input',()=>{const q=$('voiceMusicCloudSearch').value.toLowerCase();document.querySelectorAll('[data-cloud-music]').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q))})}
 if($('voiceMusicCloudList')&&!$('voiceMusicCloudList').dataset.bound){$('voiceMusicCloudList').dataset.bound='1';$('voiceMusicCloudList').addEventListener('click',async e=>{const b=e.target.closest('[data-cloud-music]');if(!b)return;if(!isCurrentVoiceUserSeated()){toast('សូមឡើងអង្គុយលើកៅអីសិន ទើបអាចបន្ថែមបទបាន');return}await saveNanoraRoomMusic({video_id:b.dataset.cloudMusic,title:b.dataset.cloudTitle,position_seconds:0,is_playing:true,started_at:new Date().toISOString()});showMusicTab('playlist')})}

 const form=$('voiceMusicForm');if(form&&!form.dataset.bound){form.dataset.bound='1';form.addEventListener('submit',async e=>{e.preventDefault();if(String(user.id)!==String(currentVoiceHostId)){toast('មានតែម្ចាស់ Room អាចបន្ថែមបទបាន');return}const input=$('voiceMusicLink'),id=nanoraYouTubeId(input?.value?.trim()||'');if(!id){toast('សូមបញ្ចូល Link YouTube ត្រឹមត្រូវ');return}await saveNanoraRoomMusic({video_id:id,title:'YouTube · '+id,position_seconds:0,is_playing:true,started_at:new Date().toISOString()});if(input)input.value='';showMusicTab('playlist')})}
 if($('voiceMusicPlay')&&!$('voiceMusicPlay').dataset.bound){$('voiceMusicPlay').dataset.bound='1';$('voiceMusicPlay').onclick=async()=>{const st=nanoraRoomMusicState;if(st?.audio_url||st?.video_id)await saveNanoraRoomMusic({video_id:st.video_id||null,audio_url:st.audio_url||null,title:st.title||'Music',position_seconds:nanoraMusicPosition(st),is_playing:true,started_at:new Date().toISOString()})}}
 if($('voiceMusicPause')&&!$('voiceMusicPause').dataset.bound){$('voiceMusicPause').dataset.bound='1';$('voiceMusicPause').onclick=async()=>{const st=nanoraRoomMusicState;if(!st?.video_id&&!st?.audio_url)return;let pos=nanoraMusicPosition(st);try{pos=st.audio_url?(nanoraRoomAudioPlayer?.currentTime??pos):(nanoraRoomMusicPlayer?.getCurrentTime?.()??pos)}catch(e){}await saveNanoraRoomMusic({video_id:st.video_id||null,audio_url:st.audio_url||null,title:st.title||'Music',position_seconds:Math.max(0,pos),is_playing:false,started_at:null})}}
 if($('voiceMusicListen')&&!$('voiceMusicListen').dataset.bound){$('voiceMusicListen').dataset.bound='1';$('voiceMusicListen').onclick=()=>{const st=nanoraRoomMusicState;if(!st?.video_id)return;loadNanoraYouTubeApi().then(()=>{const latest=nanoraRoomMusicState;if(!latest)return;nanoraRoomMusicPlayer?.seekTo?.(nanoraMusicPosition(latest),true);if(latest.is_playing)nanoraRoomMusicPlayer?.playVideo?.()}).catch(e=>toast(e.message||'YouTube មិនអាចភ្ជាប់បាន'))}}
}
async function stopNanoraRoomMusic(){if(nanoraRoomMusicChannel&&client){try{await client.removeChannel(nanoraRoomMusicChannel)}catch(e){}nanoraRoomMusicChannel=null}if(nanoraRoomMusicPlayer){try{nanoraRoomMusicPlayer.destroy()}catch(e){}nanoraRoomMusicPlayer=null}if(nanoraRoomAudioPlayer){nanoraRoomAudioPlayer.pause();nanoraRoomAudioPlayer.removeAttribute('src');nanoraRoomAudioPlayer.load();nanoraRoomAudioPlayer=null}nanoraRoomMusicState=null;nanoraRoomMusicRoomId=null}

async function joinVoiceRoom(roomId,title,roomCode){
 if(!client||!user){page('auth');toast('សូម Login មុនចូលបន្ទប់');return}
 if(liveRoom&&currentVoiceRoomId&&String(currentVoiceRoomId)!==String(roomId)){toast('សូមចាកចេញពី Room ចាស់ជាមុន');return}
 voicePreviousSpeakers=new Set();voiceSeatAssignments.clear();myVoiceSeatIndex=0;
 currentVoiceRoomId=String(roomId);currentVoiceRoomLevel=1;currentVoiceRoomExperience=0;partyLevelSnapshot=null;
 const {data:roomInfo,error:roomInfoError}=await client.from('rooms').select('host_id,title,topic,room_type,room_code,is_locked').eq('id',roomId).maybeSingle();
 if(roomInfoError||!roomInfo){toast('រកព័ត៌មានម្ចាស់ Room មិនឃើញទេ');return}
 const hostId=roomInfo.host_id;currentVoiceHostId=hostId;currentVoiceDisplayId=String(roomInfo.room_code||roomCode||'—');currentVoiceRoomLocked=!!roomInfo.is_locked;
 const {data:roomAccess,error:roomAccessError}=await client.rpc('nan_room_check_access',{target_room_id:roomId});
 if(roomAccessError){toast('ពិនិត្យសិទ្ធិចូល Room មិនបាន៖ '+roomAccessError.message);return;}
 // Legacy room-ban records no longer block joining; NANORA has no Ban/Kick controls.
 if(roomAccess==='locked'){currentVoiceRoomId=null;currentVoiceHostId=null;toast('🔒 Room កំពុង Lock · មិនអាចចូលបានទេ');return}
 if(user.id!==hostId){
  const {data:hostMember,error:hostMemberError}=await client.from('room_members').select('user_id').eq('room_id',roomId).eq('user_id',hostId).maybeSingle();
  if(hostMemberError){toast('ពិនិត្យស្ថានភាពម្ចាស់ Room មិនបាន');return}
  if(!hostMember){toast('ម្ចាស់ Room មិននៅក្នុងបន្ទប់ទេ។ សូមរង់ចាំម្ចាស់ចូលសិន។');return}
 }
 const {data:existingMembership,error:membershipCheckError}=await client.from('room_members').select('user_id').eq('room_id',roomId).eq('user_id',user.id).maybeSingle();
 if(membershipCheckError){toast('ពិនិត្យសមាជិក Room មិនបាន៖ '+membershipCheckError.message);return}
 if(!existingMembership){const {error:memberError}=await client.from('room_members').insert({room_id:roomId,user_id:user.id});if(memberError){toast('ចូលសមាជិក Room មិនបាន៖ '+memberError.message);return}}
 ensureVoicePanel();
 const isNanSignatureRoom=/^(room\s*nan|nan'?s room|nan room)$/i.test(String(roomInfo.title||'').trim());
 const voiceCard=$('voicePanel')?.querySelector('.voice-card');
 if(voiceCard)voiceCard.classList.toggle('voice-room-nan-special',isNanSignatureRoom);
 $('voicePanel').classList.remove('hidden');$('voicePanel').style.display='grid';$('voiceRoomTitle').textContent=title||'NANORA Voice';if($('voiceRoomCode'))$('voiceRoomCode').textContent=String(currentVoiceDisplayId||'—');$('voiceStatus').textContent='';$('voicePeople').innerHTML='';$('voiceAudio').innerHTML='';try{
  const {data,sdk}=await requestVoiceToken(roomId);
  const {Room,RoomEvent}=sdk;liveRoom=new Room({adaptiveStream:true,dynacast:true});
  liveRoom.on(RoomEvent.TrackSubscribed,(track,publication,participant)=>{if(track.kind==='audio'){const audio=track.attach();audio.autoplay=true;audio.setAttribute('playsinline','');audio.muted=false;audio.volume=1;$('voiceAudio').appendChild(audio);audio.play().catch(()=>{$('voiceStatus').textContent='ចុច 🔊 ដើម្បីអនុញ្ញាតឱ្យស្តាប់សំឡេង';});}updateVoicePeople()});
  liveRoom.on(RoomEvent.DataReceived,async(payload,participant)=>{try{const item=JSON.parse(new TextDecoder().decode(payload));if(item.type==='seat_leave'){if(String(user?.id)===String(currentVoiceHostId)&&participant?.identity&&String(item.user_id)===String(participant.identity)){voiceSeatAssignments.delete(String(item.user_id));await broadcastVoiceSeatSnapshot();await updateVoicePeople()}return}if(item.type==='seat_request'){if(String(user?.id)===String(currentVoiceHostId)&&participant?.identity){await updateVoicePeople();const requester=String(participant.identity);if(!voiceSeatAssignments.has(requester)){const used=new Set(voiceSeatAssignments.values());const freeSeat=Array.from({length:voiceSeatLimit()},(_,index)=>index).find(index=>!used.has(index));if(freeSeat!==undefined)voiceSeatAssignments.set(requester,freeSeat)}await broadcastVoiceSeatSnapshot();updateVoicePeople()}return}if(item.type==='seat_snapshot'&&Array.isArray(item.seats)&&String(participant?.identity)===String(currentVoiceHostId)){voiceSeatAssignments.clear();item.seats.forEach(seat=>{if(seat?.user_id&&Number.isInteger(Number(seat.seat_index))&&Number(seat.seat_index)>=0&&Number(seat.seat_index)<voiceSeatLimit())voiceSeatAssignments.set(String(seat.user_id),Number(seat.seat_index))});const localId=liveRoom?.localParticipant?.identity;if(localId&&voiceSeatAssignments.has(localId))myVoiceSeatIndex=voiceSeatAssignments.get(localId);updateVoicePeople();return}if(item.type==='seat_move'&&item.user_id&&participant?.identity===String(item.user_id)&&Number.isInteger(Number(item.seat_index))&&Number(item.seat_index)>=0&&Number(item.seat_index)<voiceSeatLimit()){if(String(user?.id)===String(currentVoiceHostId)){const movingId=String(item.user_id),targetSeat=Number(item.seat_index);const occupiedBy=[...voiceSeatAssignments.entries()].find(([id,index])=>id!==movingId&&index===targetSeat);if(!occupiedBy){voiceSeatAssignments.set(movingId,targetSeat);await broadcastVoiceSeatSnapshot()}}return}if(item.type==='roles_refresh'){voiceRoleCache={};voiceRoleRoomId=currentVoiceRoomId;await updateVoicePeople();return}if(item.type==='gift_received'){const sender=voiceProfileCache[participant?.identity]?.display_name||item.sender_name||'មិត្តភក្តិ';showVoiceGiftAnimation({...item,sender_name:sender});if(String(item.recipient_id||'')===String(user?.id||'')){loadCoinBalance().catch(error=>console.warn('Gift diamond balance refresh failed',error))}return}if(item.type==='sticker'){showVoiceSticker(participant?.identity||item.user_id,item.emoji);return}if(item.type==='welcome'||item.type==='rules'){if(!item.event_id||voiceSystemEventIds.has(item.event_id))return;voiceSystemEventIds.add(item.event_id);voiceChatHistory.push(item);renderVoiceChat();return}if(item.type==='chat'){const senderId=participant?.identity;if(senderId&&senderId===liveRoom?.localParticipant?.identity)return;if(senderId)item.user_id=String(senderId);let profile=senderId?voiceProfileCache[String(senderId)]:null;if(senderId&&!profile&&client){const {data}=await client.from('profiles').select('id,display_name,avatar_url').eq('id',senderId).maybeSingle();if(data){voiceProfileCache[String(senderId)]=data;profile=data}}if(profile){item.name=profile.display_name||item.name;item.avatarUrl=profile.avatar_url||item.avatarUrl;item.avatar=(profile.display_name||item.name||'N').slice(0,1).toUpperCase()}addVoiceChatMessage(item);if(senderId!==liveRoom?.localParticipant?.identity)showBrowserNotification('សារ Party ថ្មី · NANORA',(item.name||'មិត្តភក្តិ')+': '+String(item.text||'').slice(0,120),'nan-party-voice-'+(item.created_at||Date.now()))}}catch(e){console.warn('Invalid party message',e)}});
  liveRoom.on(RoomEvent.TrackUnsubscribed,track=>{track.detach().forEach(el=>el.remove());updateVoicePeople()});if(RoomEvent.TrackMuted)liveRoom.on(RoomEvent.TrackMuted,()=>{if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();updateVoicePeople()});if(RoomEvent.TrackUnmuted)liveRoom.on(RoomEvent.TrackUnmuted,()=>{if(typeof renderVoiceGiftRecipient==='function')renderVoiceGiftRecipient();updateVoicePeople()});
  liveRoom.on(RoomEvent.ParticipantConnected,async participant=>{await updateVoicePeople();if(String(user?.id)===String(currentVoiceHostId))await broadcastVoiceSeatSnapshot();if(user?.id!==currentVoiceHostId||!participant?.identity||voiceWelcomedParticipants.has(participant.identity))return;voiceWelcomedParticipants.add(participant.identity);try{const {data:profile}=await client.from('profiles').select('display_name').eq('id',participant.identity).maybeSingle();const guestName=profile?.display_name||'មិត្តភក្តិ';const roomName=$('voiceRoomTitle')?.textContent||'NANORA';const joinedAt=Date.now();const item={type:'welcome',event_id:participant.identity+':welcome:'+joinedAt,text:'🎉 Welcome to '+roomName+"'s Room, "+guestName+'! 💜',created_at:new Date().toISOString()};const rules={type:'rules',event_id:participant.identity+':rules:'+joinedAt,text:'📜 PARTY CHAT RULES\n💜 គោរពសមាជិកទាំងអស់។\n🚫 ហាមជេរប្រមាថ ឬរំខានអ្នកដទៃ។\n🚫 ហាម Spam និងផ្សព្វផ្សាយដោយគ្មានការអនុញ្ញាត។\n🔒 កុំចែករំលែកព័ត៌មានឯកជនរបស់អ្នកដទៃ។\n🤝 សូមរក្សាបរិយាកាសរួសរាយ និងសុវត្ថិភាព។',created_at:new Date().toISOString()};for(const message of [item,rules]){voiceSystemEventIds.add(message.event_id);voiceChatHistory.push(message);voiceBroadcast(message)}renderVoiceChat()}catch(e){console.warn('Room welcome message failed',e)}});liveRoom.on(RoomEvent.ParticipantDisconnected,updateVoicePeople);liveRoom.on(RoomEvent.ActiveSpeakersChanged,()=>{if(voiceSpeakerRenderFrame)return;voiceSpeakerRenderFrame=requestAnimationFrame(()=>{voiceSpeakerRenderFrame=0;updateVoicePeople().catch(error=>console.warn('Party speaker update failed',error));});});
  liveRoom.on(RoomEvent.Disconnected,()=>{stopNanoraRoomMusic();$('voiceStatus').textContent='បានផ្តាច់ការតភ្ជាប់';if(client&&user&&currentVoiceRoomId)client.from('room_members').delete().eq('room_id',currentVoiceRoomId).eq('user_id',user.id).then(({error})=>{if(error)console.warn('Disconnected membership cleanup failed:',error)});});
  $('voiceStatus').textContent='';
  await liveRoom.connect(data.url,data.token);
  try{await startNanoraRoomMusic(roomId)}catch(musicError){console.warn('Party Room music initialization failed:',musicError);if($('voiceMusicStatus'))$('voiceMusicStatus').textContent='Music មិនទាន់ភ្ជាប់៖ '+(musicError.message||String(musicError))}
  await trackOnlineRoom(roomId,title,currentVoiceDisplayId);await startPartyLevelTracking(roomId);
  if(roomLockChannel)await client.removeChannel(roomLockChannel);
  roomLockChannel=client.channel('nan-room-lock-'+roomId).on('postgres_changes',{event:'UPDATE',schema:'public',table:'rooms',filter:'id=eq.'+roomId},payload=>{if(!payload.new)return;const wasLocked=currentVoiceRoomLocked;currentVoiceRoomLocked=!!payload.new.is_locked;renderVoiceRoomLockState();if(wasLocked!==currentVoiceRoomLocked)toast(currentVoiceRoomLocked?'🔒 Owner/Admin បាន Lock Room':'🔓 Owner/Admin បាន Unlock Room');}).subscribe();
  renderVoiceRoomLockState();
  if(moderationChannel)await client.removeChannel(moderationChannel);
  moderationChannel=client.channel('nan-room-moderation-'+roomId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'room_moderation',filter:'room_id=eq.'+roomId},async payload=>{
    const action=payload.new;if(!action)return;
    const moderationNames={kick:'បាន Kick',ban:'បាន Ban',unban:'បាន Unban',mute:'បាន Mute Mic',unmute:'បាន Unmute Mic'};
    const actionLabel=moderationNames[action.action];
    if(actionLabel&&!voiceSystemEventIds.has(String(action.id||action.created_at))){
     const eventKey=String(action.id||action.created_at);voiceSystemEventIds.add(eventKey);
     const ids=[action.actor_id,action.user_id].filter(Boolean);
     let names={};if(ids.length){const {data:profiles}=await client.from('profiles').select('id,display_name').in('id',ids);(profiles||[]).forEach(p=>names[p.id]=p.display_name||'NAN Friend');}
     const actorName=names[action.actor_id]||'Owner/Admin',targetName=names[action.user_id]||'NAN Friend';
     const item={type:'moderation',event_id:eventKey,text:actionLabel+' · '+targetName+' ដោយ '+actorName,created_at:action.created_at||new Date().toISOString()};
     voiceChatHistory.push(item);renderVoiceChat();
    }
    if(action.user_id!==user?.id)return;
    // Ignore legacy Ban/Kick moderation events; these controls are disabled in NANORA.
    if(action.action==='mute'){try{await liveRoom?.localParticipant.setMicrophoneEnabled(false);if($('voiceMute')){$('voiceMute').textContent='🔇';$('voiceMute').title='Admin បានបិទ Mic';}$('voiceStatus').textContent='Admin បាន Mute Mic របស់អ្នក';}catch(e){console.warn('Admin mute failed',e);$('voiceStatus').textContent='មិនអាចបិទ Mic បាន៖ '+e.message}}
    if(action.action==='unmute'){try{await liveRoom?.localParticipant.setMicrophoneEnabled(true);if($('voiceMute')){$('voiceMute').textContent='🎤';$('voiceMute').title='បិទ Mic';}$('voiceStatus').textContent='Admin បាន Unmute អ្នក។ Mic អាចប្រើបានហើយ';}catch(e){console.warn('Admin unmute failed',e);$('voiceStatus').textContent='មិនអាចបើក Mic បាន៖ '+e.message}}
   }).subscribe();
  voiceSoundMuted=!!getSetting('muteSound',false);if($('voiceMenuLockRoom'))$('voiceMenuLockRoom').textContent=currentVoiceRoomLocked?'🔓 Unlock Room':'🔒 Lock Room';await liveRoom.localParticipant.setMicrophoneEnabled(!!getSetting('autoMic',true));
  $('voiceMute').textContent='🎤';$('voiceMute').title='បិទ Mic';$('voiceSound').textContent='🔊';$('voiceSound').title='បិទសំឡេង';voiceSoundMuted=false;voiceGameScore=0;$('voiceStatus').textContent='';await updateVoicePeople();if(voiceRoleRefreshTimer)clearInterval(voiceRoleRefreshTimer);voiceRoleRefreshTimer=setInterval(()=>{if(liveRoom&&currentVoiceRoomId){voiceRoleCache={};voiceRoleRoomId=currentVoiceRoomId;updateVoicePeople();}else{clearInterval(voiceRoleRefreshTimer);voiceRoleRefreshTimer=null;}},5000);await requestVoiceSeatSnapshot();
 }catch(e){
  await client.from('room_members').delete().eq('room_id',roomId).eq('user_id',user.id);
  let message=e?.message||String(e);
  if(e?.context&&typeof e.context.clone==='function'){
   try{
    const details=await e.context.clone().json();
    if(details?.error)message=details.error;
    else if(details)message=JSON.stringify(details);
   }catch(_){}
  }
  $('voiceStatus').textContent='ភ្ជាប់មិនបាន៖ '+message;
  console.error('NANORA voice error',e);
 }
}
function minimizeVoiceRoom(){if(!currentVoiceRoomId||!liveRoom)return;const panel=$('voicePanel');if(panel){panel.classList.add('hidden');panel.style.display='none';}page('rooms');let dock=$('voiceRoomReturn');if(!dock){dock=document.createElement('button');dock.id='voiceRoomReturn';dock.type='button';dock.textContent='🎙️ ត្រឡប់ទៅ Room';dock.style.cssText='position:fixed;z-index:99998;right:14px;left:auto;bottom:calc(88px + env(safe-area-inset-bottom));transform:none;border:1px solid rgba(255,255,255,.22);border-radius:24px;padding:10px 15px;background:linear-gradient(135deg,#9b5de5,#6c35b5);color:#e8bd4e;font-weight:700;box-shadow:0 6px 22px #0005;';dock.onclick=()=>{const p=$('voicePanel');if(p){p.classList.remove('hidden');p.style.display='grid';}dock.remove();};document.body.appendChild(dock);}else dock.hidden=false;toast('អ្នកនៅក្នុង Room ដដែល។ ចុចប៊ូតុងខាងក្រោមដើម្បីត្រឡប់ទៅវិញ');}
async function leaveVoiceRoom(force=false){const leavingRoomId=currentVoiceRoomId;if(!force&&client&&leavingRoomId){const {data:lockRow,error:lockError}=await client.from('rooms').select('is_locked').eq('id',leavingRoomId).maybeSingle();if(!lockError&&lockRow?.is_locked){currentVoiceRoomLocked=true;renderVoiceRoomLockState();toast('🔒 ROOM LOCKED');return;}}await stopPartyLevelTracking();const dock=$('voiceRoomReturn');if(dock)dock.remove();if(voiceRoleRefreshTimer){clearInterval(voiceRoleRefreshTimer);voiceRoleRefreshTimer=null;}if(moderationChannel){try{await client.removeChannel(moderationChannel)}catch(e){}moderationChannel=null}if(roomLockChannel){try{await client.removeChannel(roomLockChannel)}catch(e){}roomLockChannel=null}if(liveRoom){try{await liveRoom.disconnect()}catch(e){}liveRoom=null}if(client&&user&&leavingRoomId){const {error}=await client.from('room_members').delete().eq('room_id',leavingRoomId).eq('user_id',user.id);if(error)console.warn('Room member leave cleanup failed:',error)}currentVoiceRoomId=null;if(onlinePresenceChannel&&user)await trackOnlineRoom(null,'','');$('voicePanel')?.classList.add('hidden');if($('voicePanel'))$('voicePanel').style.display='none';loadOnlineFriends();}
function bindRoomJoins(){
 document.querySelectorAll('[data-friend-room-id]').forEach(b=>{b.onclick=async()=>{if(!user){page('auth');toast('សូម Login មុនចូលបន្ទប់');return}if(b.dataset.joining==='true')return;b.dataset.joining='true';b.disabled=true;try{await joinVoiceRoom(b.dataset.friendRoomId,b.dataset.friendRoomTitle||'NANORA Voice',b.dataset.friendRoomCode||'')}catch(e){toast('ចូល Room មិត្តភក្តិមិនបាន៖ '+(e.message||String(e)))}finally{b.dataset.joining='false';b.disabled=false}}});
 document.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>toast('សូមបង្កើតបន្ទប់សាធារណៈ ឬបង្ហាញបញ្ជីបន្ទប់ម្ដងទៀត'));
 document.querySelectorAll('[data-room-id]').forEach(b=>{
  // Begin requesting this room's token as soon as the user touches the Join button.
  b.onpointerdown=()=>{if(user&&b.dataset.roomId)warmVoiceToken(b.dataset.roomId)};
  b.onclick=async()=>{
  if(!user){page('auth');toast('សូម Login មុនចូលបន្ទប់');return}
  if(b.dataset.joining==='true')return;
  b.dataset.joining='true';b.disabled=true;
  const roomId=b.dataset.roomId;
  const title=b.closest('.room')?.querySelector('.room-info b')?.textContent||'NANORA Voice';
  const roomCode=(b.closest('.room')?.querySelector('.room-info small')?.textContent.match(/ROOM ID:\s*(\d{8})/)||[])[1]||'';
  try{
   await joinVoiceRoom(roomId,title,roomCode);
  }catch(e){toast('ចូលបន្ទប់មិនបាន៖ '+(e.message||String(e)))}
  finally{b.dataset.joining='false';b.disabled=false}
  };
 });
}
function escapePostHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function renderPostCards(items,followingIds=[]){
 return items.map(p=>{
  const profile=p.profiles||{},name=profile.display_name||'NAN Friend';
  const avatar=profile.avatar_url?'<img class="post-avatar-img" src="'+escapePostHtml(profile.avatar_url)+'" alt="">':escapePostHtml(name.slice(0,1).toUpperCase());
  const likes=Array.isArray(p.post_likes)?p.post_likes:[],liked=!!user&&likes.some(x=>x.user_id===user.id);
  const isFollowing=followingIds.includes(p.user_id);
  const image=p.image_url?'<img class="post-photo" src="'+escapePostHtml(p.image_url)+'" alt="Post image" loading="lazy">':'';
  const followButton=user&&p.user_id!==user.id?'<button type="button" class="post-follow" data-follow-user="'+escapePostHtml(p.user_id)+'">'+(isFollowing?'Following':'Follow')+'</button>':'';
  const deleteButton=user&&p.user_id===user.id?'<button type="button" class="post-delete" data-delete-post="'+escapePostHtml(p.id)+'">លុប Post</button>':'';
  const comments=(p.comments||[]).map(c=>'<div class="post-comment"><b>'+escapePostHtml(c.profiles?.display_name||'NAN Friend')+'</b><span>'+escapePostHtml(c.content)+'</span></div>').join('');
  const commentForm=user?'<form class="post-comment-form" data-comment-form="'+escapePostHtml(p.id)+'"><input name="content" maxlength="1000" required placeholder="សរសេរ Comment..."><button type="submit">ផ្ញើ</button></form>':'<p class="hint">Login ដើម្បី Comment</p>';
  return '<article class="post" id="post-'+escapePostHtml(p.id)+'"><div class="post-head"><div class="face">'+avatar+'</div><div class="post-author"><b>'+escapePostHtml(name)+'</b><small>'+new Date(p.created_at).toLocaleString()+'</small></div>'+followButton+deleteButton+'</div><p class="post-copy">'+escapePostHtml(p.content||'')+'</p>'+image+'<div class="post-actions"><button type="button" data-like-post="'+escapePostHtml(p.id)+'" class="'+(liked?'liked':'')+'">'+(liked?'♥':'♡')+' Like · '+likes.length+'</button><button type="button" data-share-post="'+escapePostHtml(p.id)+'">↗ Share</button></div><section class="post-comments"><div class="post-comments-title">Comment · '+(p.comments||[]).length+'</div>'+(comments||'<p class="post-no-comments">មិនទាន់មាន Comment ទេ</p>')+commentForm+'</section></article>';
 }).join('');
}
async function loadDatabaseFeed(tab='For You',containerId='discoverFeed',onlyUserId=null){
 const box=$(containerId);if(!box)return;
 const feedUserId=user?.id;
 if(!client||!feedUserId){box.innerHTML='<p class="hint">សូម Login ដើម្បីមើល និងបង្ហោះ Post ពិត។</p>';return}
 box.innerHTML=containerId==='profilePosts'?'':'<p class="hint">កំពុងទាញ Post ពី Database...</p>';
 const postBaseQuery=()=>client.from('posts').select('id,user_id,content,image_url,created_at').order('created_at',{ascending:false}).limit(100);
 let postQuery=client.from('posts').select('id,user_id,content,image_url,created_at,post_likes(user_id)').order('created_at',{ascending:false}).limit(100);
 if(onlyUserId){postQuery=postQuery.eq('user_id',onlyUserId)}
 let {data,error}=await postQuery;
 if(user?.id!==feedUserId)return;
 if(error&&/post_likes|relationship|schema cache/i.test(error.message||'')){
  let fallbackQuery=postBaseQuery();
  if(onlyUserId)fallbackQuery=fallbackQuery.eq('user_id',onlyUserId);
  const fallback=await fallbackQuery;
  data=fallback.data;error=fallback.error;
 }
 if(error){box.innerHTML='<p class="hint">ទាញ Post មិនបាន៖ '+escapePostHtml(error.message)+'</p>';return}
 data=(data||[]).map(post=>({...post,post_likes:Array.isArray(post.post_likes)?post.post_likes:[]}));
 const postUserIds=[...new Set((data||[]).map(p=>p.user_id).filter(Boolean))],postIds=(data||[]).map(p=>p.id);
 let profileMap={};
 if(postUserIds.length){
  const pr=await client.from('profiles').select('id,display_name,avatar_url').in('id',postUserIds);
  if(user?.id!==feedUserId)return;
  if(pr.error)console.warn('Post author profiles unavailable:',pr.error.message);
  else profileMap=Object.fromEntries((pr.data||[]).map(p=>[p.id,p]));
 }
 let commentMap={};
 if(postIds.length){
  const cr=await client.from('post_comments').select('id,post_id,user_id,content,created_at').in('post_id',postIds).order('created_at',{ascending:true});
  if(user?.id!==feedUserId)return;
  if(cr.error)console.warn('Post comments unavailable:',cr.error.message);
  else{
   const commentUserIds=[...new Set((cr.data||[]).map(c=>c.user_id).filter(Boolean))];
   let commentProfiles={};
   if(commentUserIds.length){
    const cp=await client.from('profiles').select('id,display_name').in('id',commentUserIds);
    if(!cp.error)commentProfiles=Object.fromEntries((cp.data||[]).map(p=>[p.id,p]));
   }
   (cr.data||[]).forEach(c=>{if(!commentMap[c.post_id])commentMap[c.post_id]=[];commentMap[c.post_id].push({...c,profiles:commentProfiles[c.user_id]||{}})});
  }
 }
 data=(data||[]).map(p=>({...p,profiles:profileMap[p.user_id]||{},comments:commentMap[p.id]||[]}));
 let followingIds=[];
 const f=await client.from('user_follows').select('following_id').eq('follower_id',feedUserId);
 if(user?.id!==feedUserId)return;
 if(!f.error)followingIds=(f.data||[]).map(x=>x.following_id);
 let items=data||[];
 if(tab==='Following'){
  items=items.filter(p=>followingIds.includes(p.user_id)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 }else if(tab==='Latest'){
  items=items.filter(p=>!followingIds.includes(p.user_id));
  for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
 }else{
  items=[...items];
  for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
 }
 if(tab==='Following'&&!items.length)box.innerHTML='<p class="hint">មិនទាន់មាន Post ពីមិត្តដែលអ្នក Follow ទេ។ ចុច Follow លើ Post របស់អ្នកដទៃជាមុន។</p>';
 else if(!items.length)box.innerHTML=onlyUserId?'<div class="lit-empty-post">📷<b>មិនទាន់មាន Post ទេ</b><small>ចែករំលែក Moments របស់អ្នកនៅទីនេះ</small></div>':'<p class="hint">មិនទាន់មាន Post ទេ។ ចុច ＋ ដើម្បីបង្ហោះ Post ដំបូង។</p>';
 else box.innerHTML=renderPostCards(items,followingIds);
}
async function loadProfilePosts(){
 if(!user){const box=$('profilePosts');if(box)box.innerHTML='<div class="lit-empty-post">📷<b>មិនទាន់មាន Post ទេ</b><small>ចូលគណនីដើម្បីមើល Moments របស់អ្នក</small></div>';return}
 await loadDatabaseFeed('Recent','profilePosts',user.id);
}
async function refreshFeeds(){
 const discoverTab=document.querySelector('[data-discover-tab].selected')?.dataset.discoverTab||'For You';
 await Promise.all([loadDatabaseFeed(discoverTab,'discoverFeed'),loadProfilePosts()]);
 if($('partychat')?.classList.contains('active')){
  const partyTab=document.querySelector('[data-feed-tab].selected')?.dataset.feedTab||'Following';
  await loadPartyRooms(partyTab);
 }
}
function openPostComposer(prefix='post'){
 if(!user){page('auth');toast('សូម Login មុនបង្ហោះ Post');return}
 const form=$(prefix==='discover'?'discoverPostForm':'postForm');
 form?.classList.remove('hidden');
 (prefix==='discover'?$('discoverPostContent'):$('postContent'))?.focus();
}
async function publishPost(content,file,messageEl){
 if(!client||!user){messageEl.textContent='សូម Login មុនបង្ហោះ Post';return}
 content=content.trim();
 if(!content&&!file){messageEl.textContent='សូមសរសេរអត្ថបទ ឬជ្រើសរើសរូបភាព';return}
 if(file&&(!file.type.startsWith('image/')||file.size>10*1024*1024)){messageEl.textContent='រូបភាពត្រូវជា JPG, PNG, WEBP ឬ GIF និងតូចជាង 10MB';return}
 messageEl.textContent='កំពុងបង្ហោះ...';
 let image_url=null;
 if(file){
  const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
  const path=user.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
  const uploaded=await client.storage.from('post-media').upload(path,file,{contentType:file.type,upsert:false});
  if(uploaded.error){messageEl.textContent='Upload រូបមិនបាន៖ '+uploaded.error.message;return}
  image_url=client.storage.from('post-media').getPublicUrl(path).data.publicUrl;
 }
 const {error}=await client.from('posts').insert({user_id:user.id,content,image_url});
 if(error){messageEl.textContent='បង្ហោះមិនបាន៖ '+error.message;return}
 $('postForm')?.reset();$('discoverPostForm')?.reset();
 $('postForm')?.classList.add('hidden');$('discoverPostForm')?.classList.add('hidden');
 messageEl.textContent='';toast('បានបង្ហោះ Post ជោគជ័យ!');await refreshFeeds();
}
async function handleFeedAction(event){
 const like=event.target.closest('[data-like-post]');
 if(like){
  if(!user){page('auth');return}
  const postId=like.dataset.likePost;
  const {data:existing}=await client.from('post_likes').select('post_id').eq('post_id',postId).eq('user_id',user.id).maybeSingle();
  const result=existing?await client.from('post_likes').delete().eq('post_id',postId).eq('user_id',user.id):await client.from('post_likes').insert({post_id:postId,user_id:user.id});
  if(result.error)toast('Like មិនបាន៖ '+result.error.message);else await refreshFeeds();
  return;
 }
 const share=event.target.closest('[data-share-post]');
 if(share){
  const shareUrl=window.location.origin+window.location.pathname+'#post-'+share.dataset.sharePost;
  try{if(navigator.share)await navigator.share({title:'NANORA',text:'មើល Post នេះនៅ NANORA',url:shareUrl});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareUrl);toast('បានចម្លង Link Post ហើយ!')}else toast('Link Post៖ '+shareUrl)}
  catch(e){if(e.name!=='AbortError')toast('Share មិនបាន៖ '+(e.message||'សូមសាកម្ដងទៀត'))}
  return;
 }
 const remove=event.target.closest('[data-delete-post]');
 if(remove){
  if(!user){page('auth');return}
  if(!await nanAppDialog({title:'លុប Post',message:'តើអ្នកចង់លុប Post នេះមែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។',confirmText:'លុប Post',danger:true}))return;
  const {error}=await client.from('posts').delete().eq('id',remove.dataset.deletePost).eq('user_id',user.id);
  if(error)toast('លុប Post មិនបាន៖ '+error.message);else{toast('បានលុប Post ហើយ');await refreshFeeds()}
  return;
 }
 const follow=event.target.closest('[data-follow-user]');
 if(follow){
  if(!user){page('auth');return}
  const target=follow.dataset.followUser;
  const {data:existing}=await client.from('user_follows').select('following_id').eq('follower_id',user.id).eq('following_id',target).maybeSingle();
  const result=existing?await client.from('user_follows').delete().eq('follower_id',user.id).eq('following_id',target):await client.from('user_follows').insert({follower_id:user.id,following_id:target});
  if(result.error)toast('Follow មិនបាន៖ '+result.error.message);else await refreshFeeds();
 }
}
async function handleFeedCommentSubmit(event){
 const form=event.target.closest('[data-comment-form]');if(!form)return;
 event.preventDefault();
 if(!user){page('auth');return}
 const input=form.querySelector('input[name="content"]'),content=input?.value.trim();if(!content)return;
 const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
 const {error}=await client.from('post_comments').insert({post_id:form.dataset.commentForm,user_id:user.id,content});
 if(error){toast('Comment មិនបាន៖ '+error.message);if(button)button.disabled=false;return}
 toast('បាន Comment ជោគជ័យ!');await refreshFeeds();
}
$('discoverFeed').addEventListener('click',handleFeedAction);
$('discoverFeed').addEventListener('submit',handleFeedCommentSubmit);
$('feedList').addEventListener('click',handleFeedAction);
$('feedList').addEventListener('submit',handleFeedCommentSubmit);
$('profilePosts').addEventListener('click',handleFeedAction);
$('profilePosts').addEventListener('submit',handleFeedCommentSubmit);
document.querySelectorAll('[data-discover-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-discover-tab]').forEach(x=>x.classList.toggle('selected',x===b));loadDatabaseFeed(b.dataset.discoverTab,'discoverFeed')}));
document.querySelectorAll('[data-feed-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-feed-tab]').forEach(x=>x.classList.toggle('selected',x===b));loadPartyRooms(b.dataset.feedTab)}));
$('createPost')?.addEventListener('click',()=>openPostComposer('post'));
if($('createDiscoverPost'))$('createDiscoverPost').onclick=()=>openPostComposer('discover');
$('cancelPost')?.addEventListener('click',()=>$('postForm')?.classList.add('hidden'));
if($('cancelDiscoverPost'))$('cancelDiscoverPost').onclick=()=>$('discoverPostForm').classList.add('hidden');
$('postForm')?.addEventListener('submit',async e=>{e.preventDefault();await publishPost($('postContent')?.value||'',$('postImage')?.files?.[0],$('postMessage'))});
if($('discoverPostForm'))$('discoverPostForm').onsubmit=async e=>{e.preventDefault();await publishPost($('discoverPostContent').value,$('discoverPostImage').files[0],$('discoverPostMessage'))};
renderPeople();renderRooms();
if($('makeRoom'))$('makeRoom').onclick=async()=>{$('sideMenu')?.classList.add('hidden');page('rooms');if(!user){page('auth');toast('សូម Login មុនបង្កើតបន្ទប់');return}const {data:owned,error}=await client.from('rooms').select('id,title').eq('host_id',user.id).limit(1);if(error){toast('ពិនិត្យបន្ទប់មិនបាន៖ '+error.message);return}if(owned?.length){$('roomForm').classList.add('hidden');toast('កំពុងចូល Party Room របស់អ្នក...');await joinVoiceRoom(owned[0].id,owned[0].title);return}$('roomMessage').textContent='';$('roomForm').classList.remove('hidden');$('roomTitle').focus()};
if($('cancelRoom'))$('cancelRoom').onclick=()=>{$('roomForm').classList.add('hidden');$('roomMessage').textContent=''};
if($('roomForm'))$('roomForm').onsubmit=async e=>{e.preventDefault();if(!client||!user){$('roomMessage').textContent='សូម Login និងភ្ជាប់ Supabase ជាមុន';return}const title=$('roomTitle').value.trim();const topic=$('roomTopic')?.value.trim()||'';if(!title)return;$('roomMessage').textContent='កំពុងពិនិត្យគណនី...';const {data:owned,error:checkError}=await client.from('rooms').select('id').eq('host_id',user.id).limit(1);if(checkError){$('roomMessage').textContent='ពិនិត្យបន្ទប់មិនបាន៖ '+checkError.message;return}if(owned?.length){$('roomMessage').textContent='គណនីនេះមាន Party Room រួចហើយ។ មួយគណនីអាចបង្កើតបានតែមួយបន្ទប់ប៉ុណ្ណោះ។';return}$('roomMessage').textContent='កំពុងបង្កើតបន្ទប់...';let roomCode=(user.email||'').toLowerCase()==='lonjamnan050@gmail.com'?'86658803':'';if(!roomCode){for(let attempt=0;attempt<12;attempt++){const candidate=String(Math.floor(10000000+Math.random()*90000000));const {data:existing}=await client.from('rooms').select('id').eq('room_code',candidate).maybeSingle();if(!existing){roomCode=candidate;break}}}if(!roomCode){$('roomMessage').textContent='មិនអាចបង្កើត ROOM ID បាន សូមសាកម្ដងទៀត';return}const {data,error}=await client.from('rooms').insert({host_id:user.id,title,topic,room_type:'Public',room_code:roomCode}).select('id,room_code').single();if(error){$('roomMessage').textContent=error.code==='23505'?'គណនីនេះមាន Party Room រួចហើយ។ មួយគណនីអាចបង្កើតបានតែមួយបន្ទប់ប៉ុណ្ណោះ។':'បង្កើតមិនបាន៖ '+error.message;return}const {error:memberError}=await client.from('room_members').upsert({room_id:data.id,user_id:user.id},{onConflict:'room_id,user_id'});if(memberError){$('roomMessage').textContent='បានបង្កើតបន្ទប់ ប៉ុន្តែចូលបន្ទប់មិនបាន៖ '+memberError.message;return}$('roomForm').reset();$('roomForm').classList.add('hidden');$('roomMessage').textContent='';toast('បានបង្កើត Room ជោគជ័យ! កំពុងចូលបន្ទប់...');await loadRooms();await joinVoiceRoom(data.id,title,data.room_code)};
const filterOverlay=$('friendFilterOverlay');
 function openFriendFilter(){filterOverlay?.classList.remove('hidden')}
 function closeFriendFilter(){filterOverlay?.classList.add('hidden')}
 if($('filterBtn'))$('filterBtn').onclick=()=>{page('friendsPage');openFriendFilter()};
 $('friendFilterClose')?.addEventListener('click',closeFriendFilter);
 filterOverlay?.addEventListener('click',e=>{if(e.target===filterOverlay)closeFriendFilter()});
 $('friendFilterApply')?.addEventListener('click',async()=>{closeFriendFilter();await loadFriendSuggestions($('friendSearchInput')?.value.trim()||'')});
 $('friendFilterReset')?.addEventListener('click',()=>{['friendFilterGender','friendFilterAge','friendFilterCountry'].forEach(id=>{const el=$(id);if(el)el.value='';});});
 $('searchBtn')?.addEventListener('click',()=>{page('friendsPage');$('friendSearchInput')?.focus()});
function notificationSeenAt(){try{return Number(localStorage.getItem('nan_party_notifications_seen')||0)}catch(e){return 0}}
function setNotificationBadge(count){const b=$('notificationBadge');if(!b)return;b.textContent=count>99?'99+':String(count);b.classList.toggle('hidden',!count)}
function openNotifications(){if(!user){page('auth');toast('សូម Login ដើម្បីមើល Notification');return}try{localStorage.setItem('nan_party_notifications_seen',String(Date.now()))}catch(e){}setNotificationBadge(0);$('notificationOverlay').classList.remove('hidden');loadNotifications()}
if($('bell'))$('bell').onclick=()=>page('meetbell');
document.querySelectorAll('[data-gender]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-gender]').forEach(x=>x.classList.toggle('selected',x===b));}));
function updateMeetAge(){const lo=Number($('meetAgeMin')?.value||21),hi=Number($('meetAgeMax')?.value||40);if($('meetAgeLabel'))$('meetAgeLabel').textContent='('+Math.min(lo,hi)+' - '+Math.max(lo,hi)+'+)';}
$('meetAgeMin')?.addEventListener('input',updateMeetAge);$('meetAgeMax')?.addEventListener('input',updateMeetAge);
$('meetAgeConfirm')?.addEventListener('click',()=>toast('បានរក្សាទុកចំណង់ចំណូលចិត្តអាយុ។'));
$('meetBellLocation')?.addEventListener('click',()=>toast('សូមអនុញ្ញាត Location ក្នុង Browser Settings។'));
if($('notificationClose'))$('notificationClose').onclick=()=>$('notificationOverlay').classList.add('hidden');
$('notificationOverlay').addEventListener('click',e=>{if(e.target===$('notificationOverlay'))$('notificationOverlay').classList.add('hidden')});

async function loadNotifications(){
 const box=$('notificationList');if(!box)return;
 if(!client||!user){box.innerHTML='<p class="hint">សូម Login ដើម្បីមើល Notification។</p>';return}
 box.innerHTML='<p class="hint">កំពុងទាញ Notification...</p>';
 try{
  const [fr,pr]=await Promise.all([
   client.from('user_follows').select('follower_id,created_at').eq('following_id',user.id).order('created_at',{ascending:false}).limit(20),
   client.from('posts').select('id,content').eq('user_id',user.id).limit(30)
  ]);
  if(fr.error)throw fr.error;if(pr.error)throw pr.error;
  const posts=pr.data||[],postIds=posts.map(p=>p.id),items=[];
  const actorIds=new Set();
  (fr.data||[]).forEach(x=>{actorIds.add(x.follower_id);items.push({kind:'follow',actor:x.follower_id,text:'បាន Add Friend មកអ្នក',created_at:x.created_at})});
  if(postIds.length){
   const [cr,lr]=await Promise.all([
    client.from('post_comments').select('user_id,post_id,content,created_at').in('post_id',postIds).neq('user_id',user.id).order('created_at',{ascending:false}).limit(20),
    client.from('post_likes').select('user_id,post_id').in('post_id',postIds).neq('user_id',user.id).limit(30)
   ]);
   if(!cr.error)(cr.data||[]).forEach(x=>{actorIds.add(x.user_id);items.push({kind:'comment',actor:x.user_id,text:'បាន Comment៖ '+String(x.content||'').slice(0,80),created_at:x.created_at})});
   if(!lr.error)(lr.data||[]).forEach(x=>{actorIds.add(x.user_id);items.push({kind:'like',actor:x.user_id,text:'បាន Like Post របស់អ្នក',created_at:new Date().toISOString()})});
  }
  let names={};if(actorIds.size){const {data}=await client.from('profiles').select('id,display_name,avatar_url').in('id',[...actorIds]);(data||[]).forEach(p=>names[p.id]=p)}
  items.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const seen=notificationSeenAt();setNotificationBadge(items.filter(x=>new Date(x.created_at||0).getTime()>seen).length);
  box.innerHTML=items.length?items.slice(0,50).map(x=>{const p=names[x.actor]||{},name=escapePostHtml(p.display_name||'មិត្តភក្តិ'),icon=x.kind==='message'?'💬':x.kind==='follow'?'👤':x.kind==='comment'?'📝':'❤️';return '<article class="notification-item"><div class="notification-icon">'+icon+'</div><div class="notification-copy"><b>'+name+'</b><span>'+escapePostHtml(x.text)+'</span><small>'+new Date(x.created_at||Date.now()).toLocaleString()+'</small></div></article>'}).join(''):'<div class="notification-empty">🔔<b>មិនទាន់មាន Notification ថ្មីទេ</b><small>ពេលមានសារ Follow Like ឬ Comment ថ្មី វានឹងបង្ហាញនៅទីនេះ។</small></div>';
 }catch(e){box.innerHTML='<p class="hint">ទាញ Notification មិនបាន៖ '+escapePostHtml(e.message||String(e))+'</p>'}
}
function setMode(m){mode=m;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===m));$('nameField').classList.toggle('hidden',m!=='signup');$('avatarField').classList.toggle('hidden',m!=='signup');$('authSubmit').textContent=m==='login'?'ចូលគណនី':'បង្កើតគណនី'}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
async function ensureProfile(){
 const authUser=user;
 if(!client||!authUser?.id)return;
 const authUserId=authUser.id;
 const metadata=authUser.user_metadata||{};
 const fallbackName=metadata.display_name||authUser.email?.split('@')[0]||'NAN Friend';
 const {data:existing,error:readError}=await client.from('profiles')
  .select('id,profile_id,display_name,avatar_url,cover_url,bio')
  .eq('id',authUserId).maybeSingle();
 if(readError)throw readError;
 let profileId=String(existing?.profile_id||metadata.profile_id||'').trim();
 if(!/^\d{8}$/.test(profileId)){
  profileId='';
 }
 if(profileId){
  const {data:duplicate,error:duplicateError}=await client.from('profiles')
   .select('id').eq('profile_id',profileId).neq('id',authUserId).limit(1).maybeSingle();
  if(duplicateError)throw duplicateError;
  if(duplicate)profileId='';
 }
 if(!profileId){
  for(let attempt=0;attempt<20;attempt++){
   const candidate=String(Math.floor(10000000+Math.random()*90000000));
   const {data:used,error:usedError}=await client.from('profiles')
    .select('id').eq('profile_id',candidate).limit(1).maybeSingle();
   if(usedError)throw usedError;
   if(!used){profileId=candidate;break}
  }
  if(!profileId)throw new Error('មិនអាចបង្កើត Profile ID ថ្មីបានទេ។ សូមសាកម្ដងទៀត។');
 }
 const profile={
  id:authUserId,
  profile_id:profileId,
  display_name:existing?.display_name||fallbackName,
  avatar_url:existing?.avatar_url||metadata.avatar_url||null,
  cover_url:existing?.cover_url||metadata.cover_url||null,
  bio:existing?.bio??metadata.bio??null
 };
 if(user?.id!==authUserId)return;
 const {error:saveError}=await client.from('profiles').upsert(profile,{onConflict:'id'});
 if(saveError)throw saveError;
 user={...authUser,user_metadata:{
  ...metadata,
  display_name:profile.display_name,
  profile_id:profile.profile_id,
  avatar_url:profile.avatar_url,
  cover_url:profile.cover_url,
  bio:profile.bio||''
 }};
 updateProfile();
 await loadCoinBalance();
 if(user?.id===authUserId)await loadProfilePosts();
 if(user?.id===authUserId&&($('discover').classList.contains('active')||$('partychat').classList.contains('active')))refreshFeeds();
}
function startBanListener(){
 if(!client||!user)return;
 if(banChannel)client.removeChannel(banChannel);
 banChannel=client.channel('nan-account-ban-'+user.id)
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'user_bans',filter:'user_id=eq.'+user.id},async payload=>{
   toast('គណនីរបស់អ្នកត្រូវបាន Ban៖ '+(payload.new?.reason||''));
   if(moderationChannel){await client.removeChannel(moderationChannel);moderationChannel=null}
   await client.auth.signOut();user=null;updateProfile();page('auth');
  }).subscribe();
}
async function checkMyBan(){
 if(!client||!user)return false;
 try{const {data,error}=await client.rpc('nan_check_my_ban');if(error)throw error;const row=Array.isArray(data)?data[0]:data;if(row?.is_banned){toast('គណនីនេះត្រូវបាន Ban៖ '+(row.reason||''));await client.auth.signOut();user=null;updateProfile();page('auth');return true}}catch(error){console.warn('Ban check unavailable:',error.message)}
 return false;
}
function updateProfile(){const bioEl=$('profileBioText');if(bioEl)bioEl.textContent=user?.user_metadata?.bio||'✨ Make friends • Share moments • Be happy';const tagsEl=$('profileTagsDisplay');if(tagsEl){const tags=Array.isArray(user?.user_metadata?.profile_tags)?user.user_metadata.profile_tags:[];tagsEl.innerHTML=tags.map(tag=>'<span class="profile-tag-pill">'+escapePostHtml(tag)+'</span>').join('');tagsEl.hidden=!tags.length;}const idEl=$('profileIdValue');if(idEl)idEl.textContent=user?.user_metadata?.profile_id||'—';let n=user?.user_metadata?.display_name||user?.email?.split('@')[0]||'NAN Friend';const nameEl=$('profileName');if(nameEl)nameEl.textContent=n;let avatar=user?.user_metadata?.avatar_url;const avatarEl=$('profileAvatar');if(avatarEl)avatarEl.innerHTML=avatar?'<img src="'+avatar+'" alt="Profile">':n.slice(0,1).toUpperCase();const navAvatar=$('navProfileAvatar');if(navAvatar)navAvatar.innerHTML=avatar?'<img src="'+avatar+'" alt="">':'';let cover=user?.user_metadata?.cover_url;const coverEl=document.querySelector('.profile-cover');if(coverEl){coverEl.classList.toggle('has-cover',!!cover);coverEl.style.setProperty('background-image',cover?'url('+JSON.stringify(cover)+')':'linear-gradient(135deg,#56326b,#262e55)','important');coverEl.style.backgroundSize='cover';coverEl.style.backgroundPosition='center';coverEl.style.backgroundRepeat='no-repeat'}const loginEl=$('loginTop');if(loginEl)loginEl.textContent=user?'គណនី':'ចូលគណនី';if(user)loadCoinBalance();else{coinBalance=0;const coinEl=$('profileCoinBalance');if(coinEl)coinEl.textContent='💎 0 កាក់'}}

const diamondShopOverlay=$('diamondShopOverlay');
const diamondPlayProducts={
 '0.49':{sku:'nan_diamond_049',diamonds:540},
 '0.99':{sku:'nan_diamond_099',diamonds:1090},
 '2.99':{sku:'nan_diamond_299',diamonds:3290},
 '6.99':{sku:'nan_diamond_699',diamonds:7690},
 '34.99':{sku:'nan_diamond_3499',diamonds:38490},
 '84.99':{sku:'nan_diamond_8499',diamonds:93490},
 '249.99':{sku:'nan_diamond_24999',diamonds:274990}
};
let diamondPlayServicePromise=null;
async function getDiamondPlayService(){
 if(!('getDigitalGoodsService'in window))throw new Error('Google Play Billing អាចប្រើបានតែក្នុង NAN PARTY ដែលដំឡើងពី Play Store ប៉ុណ្ណោះ');
 if(!diamondPlayServicePromise)diamondPlayServicePromise=window.getDigitalGoodsService('https://play.google.com/billing');
 return await diamondPlayServicePromise;
}
async function refreshDiamondPlayPrices(){
 try{
  const service=await getDiamondPlayService();
  const details=await service.getDetails(Object.values(diamondPlayProducts).map(x=>x.sku));
  (details||[]).forEach(item=>{
   const entry=Object.entries(diamondPlayProducts).find(([,p])=>p.sku===item.itemId);
   if(!entry||!item.price)return;
   const pack=document.querySelector('[data-diamond-pack="'+entry[0]+'"]');
   const price=pack?.querySelector('strong');
   if(price)price.textContent=new Intl.NumberFormat(navigator.language,{style:'currency',currency:item.price.currency}).format(Number(item.price.value));
  });
 }catch(error){console.info('Google Play Billing not ready yet:',error?.message||error);}
}
async function purchaseDiamondPack(pack){
 if(!user||!client){page('auth');toast('សូម Login មុនទិញពេជ្រ');return;}
 const price=pack?.dataset?.diamondPack;
 const product=diamondPlayProducts[price];
 if(!product){toast('កញ្ចប់ពេជ្រមិនត្រឹមត្រូវទេ');return;}
 if(typeof PaymentRequest==='undefined'){toast('ឧបករណ៍នេះមិនគាំទ្រ Google Play Payment ទេ');return;}
 pack.disabled=true;
 let paymentResponse=null;
 let completed=false;
 try{
  const service=await getDiamondPlayService();
  const details=await service.getDetails([product.sku]);
  if(!details?.some(item=>item.itemId===product.sku))throw new Error('រកមិនឃើញផលិតផលនេះក្នុង Google Play Console ទេ');
  const request=new PaymentRequest(
   [{supportedMethods:'https://play.google.com/billing',data:{sku:product.sku}}],
   {total:{label:'NAN PARTY Diamond',amount:{currency:'USD',value:'0'}}}
  );
  paymentResponse=await request.show();
  const purchaseToken=paymentResponse?.details?.purchaseToken;
  if(!purchaseToken)throw new Error('Google Play មិនបានផ្ដល់ Purchase Token ទេ');
  const result=await client.functions.invoke('verify-play-purchase',{body:{productId:product.sku,purchaseToken}});
  if(result.error||!result.data?.success){
   try{await paymentResponse.complete('fail');completed=true}catch(_){}
   throw new Error(result.data?.error||result.error?.message||'ផ្ទៀងផ្ទាត់ការទូទាត់មិនបានទេ');
  }
  await paymentResponse.complete('success');
  completed=true;
  await loadCoinBalance();
  if($('diamondShopBalance'))$('diamondShopBalance').textContent='💎 '+Number(coinBalance||result.data.balance||0).toLocaleString();
  toast('ទិញបានជោគជ័យ! បានបញ្ចូល '+Number(result.data.diamonds||product.diamonds).toLocaleString()+' 💎');
  if(result.data.consumePending)console.warn('Google Play purchase consume is pending; backend retry is required.');
 }catch(error){
  if(paymentResponse&&!completed){try{await paymentResponse.complete('fail')}catch(_){}}
  if(error?.name==='AbortError'){toast('បានបោះបង់ការទិញ');}
  else{console.error('NAN PARTY Google Play purchase:',error);toast(error?.message||'ទិញពេជ្រមិនបានទេ');}
 }finally{pack.disabled=false;}
}
function openDiamondShop(){if(!user){page('auth');toast('សូមចូលគណនីជាមុន');return}if(!diamondShopOverlay)return;diamondShopOverlay.hidden=false;$('diamondShopBalance').textContent='💎 '+Number(coinBalance||0).toLocaleString();refreshDiamondPlayPrices();}
function closeDiamondShop(){if(diamondShopOverlay)diamondShopOverlay.hidden=true;}
document.querySelector('.profile-menu button:nth-child(3)')?.addEventListener('click',openDiamondShop);
$('profileCoinBalance')?.addEventListener('click',openDiamondShop);
diamondShopOverlay?.addEventListener('click',e=>{
 if(e.target===diamondShopOverlay||e.target.closest('[data-diamond-close]'))closeDiamondShop();
 const pack=e.target.closest('[data-diamond-pack]');
 if(pack)purchaseDiamondPack(pack);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDiamondShop();});
$('copyProfileId')?.addEventListener('click',async()=>{const value=user?.user_metadata?.profile_id||'';try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(String(value));else{const field=document.createElement('textarea');field.value=String(value);field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('copy failed')}toast('PROFILE ID បានចម្លងហើយ')}catch(error){toast('ចម្លងមិនបាន សូមសាកម្ដងទៀត')}});
$('loginTop')?.addEventListener('click',()=>page(user?'profile':'auth'));
async function uploadProfileCover(file){if(!client||!file)return null;if(!file.type.startsWith('image/'))throw new Error('សូមជ្រើសរើសរូបភាព Background');if(file.size>5*1024*1024)throw new Error('រូបភាព Background ត្រូវតូចជាង 5MB');const {data:authData,error:authError}=await client.auth.getUser();const authUser=authData?.user;if(authError||!authUser)throw new Error('សូម Login ម្តងទៀត');const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';const path=authUser.id+'/cover-'+Date.now()+'.'+ext;const {error}=await client.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type});if(error)throw error;const {data}=client.storage.from('avatars').getPublicUrl(path);const cover_url=data.publicUrl;const {data:updated,error:updateError}=await client.auth.updateUser({data:{cover_url}});if(updateError)throw updateError;const {error:profileError}=await client.from('profiles').upsert({id:authUser.id,display_name:authUser.user_metadata?.display_name||authUser.email?.split('@')[0]||'NAN Friend',avatar_url:authUser.user_metadata?.avatar_url||null,cover_url},{onConflict:'id'});if(profileError)throw profileError;user={...authUser,user_metadata:{...authUser.user_metadata,...updated.user.user_metadata,cover_url}};updateProfile();return cover_url}
async function uploadAvatar(file){if(!client||!file)return null;if(!file.type.startsWith('image/'))throw new Error('សូមជ្រើសរើសឯកសាររូបភាព');if(file.size>5*1024*1024)throw new Error('រូបភាពត្រូវតូចជាង 5MB');const {data:authData,error:authError}=await client.auth.getUser();const authUser=authData?.user;if(authError||!authUser)throw new Error('សូម Login ម្តងទៀត');const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';const path=authUser.id+'/'+Date.now()+'.'+ext;const {error}=await client.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type});if(error)throw error;const {data}=client.storage.from('avatars').getPublicUrl(path);const avatar_url=data.publicUrl;const {data:updated,error:updateError}=await client.auth.updateUser({data:{avatar_url}});if(updateError)throw updateError;const {error:profileError}=await client.from('profiles').upsert({id:authUser.id,display_name:authUser.user_metadata?.display_name||authUser.email?.split('@')[0]||'NAN Friend',avatar_url},{onConflict:'id'});if(profileError)throw profileError;user={...authUser,user_metadata:{...authUser.user_metadata,...updated.user.user_metadata,avatar_url}};updateProfile();return avatar_url}
$('avatarFile').onchange=()=>{const f=$('avatarFile').files[0];if(!f)return;const img=$('avatarPreview');img.src=URL.createObjectURL(f);img.classList.remove('hidden')};
 ['editAvatarFile','editCoverFile'].forEach(id=>{const input=$(id),name=$(id+'Name');input?.addEventListener('change',()=>{if(name)name.textContent=input.files?.[0]?.name||'មិនទាន់បានជ្រើសរើស'})});


if($('editProfileCover'))$('editProfileCover').onclick=()=>{if(!user){page('auth');return}const pick=document.createElement('input');pick.type='file';pick.accept='image/*';pick.onchange=async()=>{try{await uploadProfileCover(pick.files[0]);toast('បានប្តូរ Background Profile ហើយ')}catch(e){toast('បញ្ហា៖ '+e.message)}};pick.click()};
const editTagCatalog={Soulprint:['Introvert','Humorous','Video','Gentle','Photography','Extrovert','Easy-going','Respects all religions','Highly values faith','Lovely','Non-smoker','Romantic','Doesn’t drink alcohol','Traditional','Z Generation','Not into clubs','Sporty','Slow to anger','Clingy','Not toxic','Generous','Night owl','Lonely','Bilingual/multilingual','Cool','Gym Addict','Shy','Has pets','Good at cooking','Socialist','Quiet','Skilled in music','Otaku','Golden voice','Artistic soul','Chatterbox','Boring','Anime fan'],Needs:['Friendship','Love','Serious relationship','New friends','Good listener','Honesty'],Career:['Student','Business','Merchant/Trader','Designer','Developer','Creator','Teacher','Other'],Music:['Pop','K-pop','Rock','Hip-hop','R&B','Jazz','Classical','Traditional'],Film:['Action','Comedy','Romance','Horror','Anime','Drama','Documentary']};
let editTagCategory='Soulprint',editSelectedTags=new Set();
function renderEditTags(){const box=$('editTagOptions');if(!box)return;box.innerHTML=(editTagCatalog[editTagCategory]||[]).map(tag=>'<button type="button" class="edit-tag-chip '+(editSelectedTags.has(tag)?'selected':'')+'" data-edit-tag="'+escapePostHtml(tag)+'">'+escapePostHtml(tag)+'</button>').join('')}
function openEditProfile(){if(!user){page('auth');return}editSelectedTags=new Set(Array.isArray(user.user_metadata?.profile_tags)?user.user_metadata.profile_tags:[]);editTagCategory='Soulprint';$('editNickname').value=user.user_metadata?.display_name||user.email?.split('@')[0]||'';$('editLitId').textContent=user.user_metadata?.profile_id||'—';$('editBirthday').value=user.user_metadata?.birthday||'';$('editBioText').value=user.user_metadata?.bio||'';$('editBioCount').textContent=$('editBioText').value.length+'/200';document.querySelectorAll('[data-tag-category]').forEach(b=>b.classList.toggle('selected',b.dataset.tagCategory===editTagCategory));renderEditTags();$('editProfileHint').textContent='';$('editProfileOverlay').classList.remove('hidden')}
if($('editProfile'))$('editProfile').onclick=openEditProfile;
if($('settingsEditProfile'))$('settingsEditProfile').onclick=()=>{ $('settingsOverlay').classList.add('hidden');openEditProfile() };
if($('editProfileBack'))$('editProfileBack').onclick=()=>$('editProfileOverlay').classList.add('hidden');
$('editBioText').oninput=()=>$('editBioCount').textContent=$('editBioText').value.length+'/200';
if($('editTagTabs'))$('editTagTabs').onclick=e=>{const b=e.target.closest('[data-tag-category]');if(!b)return;editTagCategory=b.dataset.tagCategory;document.querySelectorAll('[data-tag-category]').forEach(x=>x.classList.toggle('selected',x===b));renderEditTags()};
if($('editTagOptions'))$('editTagOptions').onclick=e=>{const b=e.target.closest('[data-edit-tag]');if(!b)return;const tag=b.dataset.editTag;if(editSelectedTags.has(tag))editSelectedTags.delete(tag);else if(editSelectedTags.size<12)editSelectedTags.add(tag);else{toast('អាចជ្រើសរើស Tags បានច្រើនបំផុត 12');return}renderEditTags()};
if($('editProfileSave'))$('editProfileSave').onclick=async()=>{if(!user||!client)return;const btn=$('editProfileSave'),display_name=$('editNickname').value.trim(),bio=$('editBioText').value.trim().slice(0,200),birthday=$('editBirthday').value,profile_tags=[...editSelectedTags];if(!display_name){toast('សូមបញ្ចូល Nickname');return}btn.disabled=true;btn.textContent='Saving...';try{const avatarFile=$('editAvatarFile')?.files?.[0],coverFile=$('editCoverFile')?.files?.[0];if(avatarFile)await uploadAvatar(avatarFile);if(coverFile)await uploadProfileCover(coverFile);const {data,error}=await client.auth.updateUser({data:{...user.user_metadata,display_name,bio,birthday,profile_tags}});if(error)throw error;const {error:profileError}=await client.from('profiles').upsert({id:user.id,display_name,bio,avatar_url:user.user_metadata?.avatar_url||null,cover_url:user.user_metadata?.cover_url||null},{onConflict:'id'});if(profileError)throw profileError;user=data.user||{...user,user_metadata:{...user.user_metadata,display_name,bio,birthday,profile_tags}};updateProfile();$('editAvatarFile').value='';$('editCoverFile').value='';$('editProfileOverlay').classList.add('hidden');toast('បានរក្សាទុក Profile ហើយ')}catch(e){$('editProfileHint').textContent='រក្សាទុកមិនបាន៖ '+(e.message||'សូមពិនិត្យការភ្ជាប់');toast('រក្សាទុក Profile មិនបាន')}finally{btn.disabled=false;btn.textContent='Done'}};
if($('facebookLogin'))$('facebookLogin').onclick=async()=>{
 if(!client){$('authMessage').textContent='មិនអាចភ្ជាប់ Database បានទេ។';return}
 const btn=$('facebookLogin');btn.disabled=true;$('authMessage').textContent='កំពុងភ្ជាប់ទៅ Facebook...';
 try{
  const {data,error}=await client.auth.signInWithOAuth({provider:'facebook',options:{redirectTo:window.location.origin+window.location.pathname,scopes:'public_profile,email'}});
  if(error)throw error;
  if(data?.url)window.location.assign(data.url);
  else throw new Error('មិនទទួលបានតំណភ្ជាប់ Facebook');
 }catch(err){
  $('authMessage').textContent='ភ្ជាប់ Facebook មិនបាន៖ '+(err.message||'សូមពិនិត្យ Facebook Login Provider');
  btn.disabled=false;
 }
};
if($('authForm'))$('authForm').onsubmit=async e=>{
 e.preventDefault();
 if(!client){$('authMessage').textContent='មិនអាចភ្ជាប់ Database បានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយសាកម្ដងទៀត។';return}
 const submit=$('authSubmit'),email=$('email').value.trim(),password=$('password').value,action=mode;
 submit.disabled=true;submit.textContent='កំពុងដំណើរការ...';$('authMessage').textContent='កំពុងពិនិត្យគណនី...';
 try{
  const r=action==='signup'
   ?await client.auth.signUp({email,password,options:{data:{display_name:$('displayName').value.trim()||email.split('@')[0]}}})
   :await client.auth.signInWithPassword({email,password});
  if(r.error)throw r.error;
  // Supabase returns an obfuscated user with no identities when this email is already registered.
  if(action==='signup'&&r.data.user&&Array.isArray(r.data.user.identities)&&r.data.user.identities.length===0){
   throw new Error('អ៊ីមែលនេះបានបង្កើតគណនីរួចហើយ។ សូមចូលគណនី (Login) ជំនួសវិញ។');
  }
  if(action==='signup'&&!r.data.session){
   $('authMessage').textContent='បានបង្កើតគណនីហើយ។ សូមពិនិត្យអ៊ីមែល រួចចុចបញ្ជាក់ មុនចូលគណនី។';
   return;
  }
  user=r.data.user;
  if(await checkMyBan())return;
  updateProfile();
  page('profile');
  $('authMessage').textContent='បានចូលគណនីជោគជ័យ!';
  toast('បានចូលគណនីជោគជ័យ!');
  try{await ensureProfile()}catch(profileError){console.warn('Profile initialization failed:',profileError);$('authMessage').textContent='ចូលគណនីបានហើយ ប៉ុន្តែទាញ Profile មិនបាន៖ '+(profileError.message||'Database/RLS error')}
  startNotificationListener();startBanListener();startOnlinePresence();
  if(action==='signup'&&$('avatarFile').files[0]){
   try{await uploadAvatar($('avatarFile').files[0])}
   catch(err){$('authMessage').textContent='ចូលគណនីបានហើយ ប៉ុន្តែរូប Profile មិនទាន់ Upload៖ '+err.message}
  }
 }catch(err){
  const message=err?.message||'មានបញ្ហាក្នុងការចូលគណនី។ សូមសាកម្ដងទៀត។';
  $('authMessage').textContent=message==='Invalid login credentials'?'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ។':message==='Email not confirmed'?'អ៊ីមែលមិនទាន់បានបញ្ជាក់ទេ។ សូមពិនិត្យ Inbox ឬ Spam។':message;
 }finally{
  submit.disabled=false;submit.textContent=mode==='login'?'ចូលគណនី':'បង្កើតគណនី';
 }
};
function chatLocalStore(key,fallback={}){try{return JSON.parse(localStorage.getItem('nan_party_chat_'+key)||'null')||fallback}catch(e){return fallback}}
function chatPeerBlocked(peerId=activeChatUserId){const list=chatLocalStore('blocked_'+user?.id,{});return !!list[String(peerId)]}
function chatPeerAlias(peerId=activeChatUserId,fallback=activeChatName){const names=chatLocalStore('aliases_'+user?.id,{});return names[String(peerId)]||fallback}
async function nanAppDialog({title,message,initial='',placeholder='',input=false,confirmText='បន្ត',danger=false}={}){
 return new Promise(resolve=>{
  const backdrop=document.createElement('div');backdrop.className='community-profile-dialog-backdrop';
  const panel=document.createElement('section');panel.className='community-profile-dialog';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  const mark=document.createElement('div');mark.className='community-profile-dialog-mark';mark.textContent=danger?'⚠️':'💜';
  const heading=document.createElement('h3');heading.textContent=title||'NANORA';
  const detail=document.createElement('p');detail.textContent=message||'';
  panel.append(mark,heading,detail);
  let field=null;if(input){field=document.createElement('textarea');field.maxLength=500;field.placeholder=placeholder||'';field.value=initial||'';panel.appendChild(field);}
  const actions=document.createElement('div');actions.className='community-profile-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='បោះបង់';
  const ok=document.createElement('button');ok.type='button';ok.className=danger?'danger':'primary';ok.textContent=confirmText;
  actions.append(cancel,ok);panel.appendChild(actions);backdrop.appendChild(panel);document.body.appendChild(backdrop);
  const finish=value=>{backdrop.remove();resolve(value)};
  cancel.onclick=()=>finish(null);ok.onclick=()=>finish(input?(field.value||'').trim():true);
  backdrop.onclick=e=>{if(e.target===backdrop)finish(null)};
  if(field){field.focus();field.setSelectionRange(field.value.length,field.value.length)}
 });
}
function updateChatBlockState(){const blocked=chatPeerBlocked();const input=$('messageInput'),send=$('messageForm')?.querySelector('button[type="submit"]');if(input)input.disabled=blocked;if(send)send.disabled=blocked;if($('chatMessage'))$('chatMessage').textContent=blocked?'អ្នកបាន Block មិត្តនេះ។ សូម Unblock មុនផ្ញើសារ។':'';const action=$('chatMenuBlock');if(action)action.textContent=blocked?'♻️ Unblock មិត្ត':'⛔ Block មិត្ត'}
function applyDirectChatBackground(){const box=$('realChat');if(!box||!user||!activeChatUserId)return;const bg=chatLocalStore('backgrounds_'+user.id,{})[String(activeChatUserId)];if(bg){box.style.setProperty('--direct-chat-background','url('+JSON.stringify(String(bg))+')')}else{box.style.removeProperty('--direct-chat-background')}box.style.backgroundSize='cover';box.style.backgroundPosition='center';box.style.backgroundRepeat='no-repeat'}
function openChatMoreMenu(){const menu=$('chatMoreMenu');if(!menu)return;menu.hidden=!menu.hidden;if(!menu.hidden)updateChatBlockState()}
function initDirectChatMenu(){
 const more=$('chatMoreButton'),menu=$('chatMoreMenu'),file=$('chatBackgroundFile');
 if(more)more.onclick=e=>{e.stopPropagation();openChatMoreMenu()};
 if(menu)menu.onclick=async e=>{const action=e.target.closest('[data-chat-action]')?.dataset.chatAction;if(!action)return;menu.hidden=true;
  if(action==='background'){file?.click();return}
  if(action==='rename'){const current=chatPeerAlias();const next=await nanAppDialog({title:'កែឈ្មោះមិត្ត',message:'ដាក់ឈ្មោះដែលអ្នកចង់បង្ហាញក្នុង Chat។',initial:current,placeholder:'ឈ្មោះមិត្ត',input:true,confirmText:'រក្សាទុក'});if(next===null)return;const name=next.trim().slice(0,40);if(!name){toast('សូមបញ្ចូលឈ្មោះ');return}const names=chatLocalStore('aliases_'+user.id,{});names[String(activeChatUserId)]=name;localStorage.setItem('nan_party_chat_aliases_'+user.id,JSON.stringify(names));activeChatName=name;$('chatTitle').textContent=name;toast('បានប្ដូរឈ្មោះក្នុង Chat ហើយ');return}
  if(action==='block'){const blocked=chatPeerBlocked();if(blocked){const list=chatLocalStore('blocked_'+user.id,{});delete list[String(activeChatUserId)];localStorage.setItem('nan_party_chat_blocked_'+user.id,JSON.stringify(list));toast('បាន Unblock មិត្តហើយ')}else{if(!await nanAppDialog({title:'Block មិត្ត',message:'អ្នកនឹងមិនអាចផ្ញើសារទៅគាត់បានទេ។ តើចង់បន្តមែនទេ?',confirmText:'Block',danger:true}))return;const list=chatLocalStore('blocked_'+user.id,{});list[String(activeChatUserId)]=true;localStorage.setItem('nan_party_chat_blocked_'+user.id,JSON.stringify(list));toast('បាន Block មិត្តនេះហើយ')}updateChatBlockState();return}
 };
 if(file)file.onchange=async()=>{const picked=file.files?.[0];if(!picked)return;if(!picked.type.startsWith('image/')){toast('សូមជ្រើសរើសរូបភាព');file.value='';return}if(!client||!user||!activeChatUserId){toast('សូមបើក Chat មុនជ្រើសរើស Background');file.value='';return}try{toast('កំពុង Upload Background...');const {data:authData,error:authError}=await client.auth.getUser();const authUser=authData?.user;if(authError||!authUser)throw new Error('សូម Login ម្តងទៀត');const ext=(picked.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';const path=authUser.id+'/chat-background-'+String(activeChatUserId)+'-'+Date.now()+'.'+ext;const {error:uploadError}=await client.storage.from('avatars').upload(path,picked,{upsert:false,contentType:picked.type});if(uploadError)throw uploadError;const {data}=client.storage.from('avatars').getPublicUrl(path);const all=chatLocalStore('backgrounds_'+user.id,{});all[String(activeChatUserId)]=data.publicUrl;localStorage.setItem('nan_party_chat_backgrounds_'+user.id,JSON.stringify(all));applyDirectChatBackground();toast('បានប្ដូរ Background ហើយ')}catch(e){console.warn('Chat background upload failed:',e);toast('Upload Background មិនបាន៖ '+(e?.message||'សូមសាកម្ដងទៀត'))}finally{file.value=''}};
 document.addEventListener('click',e=>{if(menu&&!menu.hidden&&!e.target.closest('.chat-more-wrap'))menu.hidden=true});
}
async function openDirectConversation(otherUserId,otherName='NAN Friend'){
 if(!client||!user){page('auth');toast('សូម Login មុនប្រើ Chat');return;}
 if(otherUserId===user.id){toast('មិនអាច Chat ជាមួយគណនីខ្លួនឯងបានទេ');return;}
 const {data:blockedRows,error:blockCheckError}=await client.from('user_blocks').select('blocker_id,blocked_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+otherUserId+'),and(blocker_id.eq.'+otherUserId+',blocked_id.eq.'+user.id+')');
 if(blockCheckError){toast('មិនអាចពិនិត្យ Block បាន៖ '+blockCheckError.message);return;}
 if(blockedRows?.length){toast('មិនអាចបើក Chat បានទេ ព្រោះមានគណនីមួយបាន Block');return;}
 $('messages').innerHTML='<p class="hint">កំពុងបើក Private Chat...</p>';
 $('chatMessage').textContent='';
 $('chatTitle').textContent=otherName;
 $('conversationList').classList.add('hidden');
 $('friendStrip').classList.add('hidden');
 $('realChat').classList.remove('hidden');
 $('realChat').style.display='block';
 const chatPage=$('messagesPage');
 document.body.classList.remove('partychat-mode');
 document.body.classList.add('messages-mode');
 document.querySelectorAll('.page').forEach(section=>section.classList.remove('active'));
 chatPage.classList.add('active');
 document.querySelectorAll('.nav').forEach(nav=>nav.classList.toggle('selected',nav.dataset.nav==='messagesPage'));
 const {data:conversationId,error}=await client.rpc('get_or_create_direct_conversation',{other_user_id:otherUserId});
 if(error||!conversationId){$('messages').innerHTML='';$('chatMessage').textContent=error?.message||'មិនអាចបង្កើត Private Chat បានទេ';return;}
 activeConversationId=conversationId;
 activeChatUserId=otherUserId;
 activeChatName=chatPeerAlias(otherUserId,otherName);
 $('chatTitle').textContent=activeChatName;
 $('chatHeadAvatar').textContent=(otherName||'N').slice(0,1).toUpperCase();
 updateChatPeerPresenceStatus();
 const {data:peer}=await client.from('profiles').select('avatar_url').eq('id',otherUserId).maybeSingle();
 if(peer?.avatar_url)$('chatHeadAvatar').innerHTML='<img src="'+escapePostHtml(peer.avatar_url)+'" alt="">';
 await loadMessages();
 applyDirectChatBackground();updateChatBlockState();
}
async function loadChats(){
 const list=$('conversationList');
 if(!client||!user){$('friendStrip').classList.add('hidden');list.innerHTML='<div class="chat-login-empty"><div class="chat-login-icon">💬</div><b>NANORA Private Chat</b><small>សូម Login ដើម្បីប្រើ Chat</small></div>';return;}
 $('friendStrip').classList.add('hidden');
 list.innerHTML='<p class="hint">កំពុងទាញសន្ទនា...</p>';
 const {data:conversations,error}=await client.from('direct_conversations').select('id,user_one,user_two,created_at').or('user_one.eq.'+user.id+',user_two.eq.'+user.id).order('created_at',{ascending:false});
 if(error){list.innerHTML='<p class="hint">ទាញ Chat មិនបាន៖ '+escapePostHtml(error.message)+'</p>';return;}
 if(!conversations?.length){list.innerHTML='<div class="chat-login-empty"><div class="chat-login-icon">💜</div><b>NANORA Private Chat</b><small>ចូលទៅ Profile មិត្តភក្តិ ហើយចុច Message ដើម្បីចាប់ផ្ដើមសន្ទនា។</small></div>';return;}
 const otherIds=conversations.map(c=>c.user_one===user.id?c.user_two:c.user_one);
 const {data:people}=await client.from('profiles').select('id,display_name,avatar_url').in('id',otherIds);
 const personMap=new Map((people||[]).map(p=>[p.id,p]));
 const {data:latest}=await client.from('direct_messages').select('conversation_id,body,created_at').in('conversation_id',conversations.map(c=>c.id)).order('created_at',{ascending:false});
 const latestMap=new Map();(latest||[]).forEach(m=>{if(!latestMap.has(m.conversation_id))latestMap.set(m.conversation_id,m)});
 list.innerHTML=conversations.map(c=>{
  const otherId=c.user_one===user.id?c.user_two:c.user_one;
  const person=personMap.get(otherId)||{};
  const name=person.display_name||'NAN Friend';
  const avatar=person.avatar_url?'<img src="'+escapePostHtml(person.avatar_url)+'" alt="">':escapePostHtml(name.slice(0,1).toUpperCase());
  const preview=latestMap.get(c.id)?.body||'ចាប់ផ្ដើមសន្ទនាថ្មី';
  return '<article class="conversation chat-conversation-row"><button type="button" class="chat-profile-open" data-view-profile="'+escapePostHtml(otherId)+'" aria-label="មើល Profile '+escapePostHtml(name)+'"><span class="face">'+avatar+'</span></button><button type="button" class="chat-conversation-open" data-direct-chat="'+escapePostHtml(c.id)+'" data-other-user="'+escapePostHtml(otherId)+'" data-other-name="'+escapePostHtml(name)+'"><b>'+escapePostHtml(name)+'</b><small>'+escapePostHtml(preview)+'</small></button></article>';
 }).join('');
 list.querySelectorAll('[data-view-profile]').forEach(button=>button.addEventListener('click',()=>openCommunityProfile(button.dataset.viewProfile)));
 list.querySelectorAll('[data-direct-chat]').forEach(button=>button.addEventListener('click',()=>openDirectConversation(button.dataset.otherUser,button.dataset.otherName)));
}
if($('backChats'))$('backChats').onclick=async()=>{
 if(channel){await client.removeChannel(channel);channel=null;}
 activeConversationId=null;activeChatUserId=null;
 $('realChat').classList.add('hidden');$('conversationList').classList.remove('hidden');
 $('chatTitle').textContent='NANORA Chat';
 await loadChats();
};
async function loadMessages(){
 const box=$('messages');if(!client||!user||!activeConversationId)return;
 box.innerHTML='<p class="hint">កំពុងទាញសារ...</p>';
 const {data,error}=await client.from('direct_messages').select('id,sender_id,body,created_at,profiles(display_name,avatar_url)').eq('conversation_id',activeConversationId).order('created_at',{ascending:true}).limit(100);
 if(error){box.textContent=error.message;return;}
 box.innerHTML='';(data||[]).forEach(addMessage);
 if(channel)await client.removeChannel(channel);
 const conversationId=activeConversationId;
 channel=client.channel('nan-party-direct-'+conversationId).on('postgres_changes',{event:'INSERT',schema:'public',table:'direct_messages',filter:'conversation_id=eq.'+conversationId},async payload=>{
  if(activeConversationId!==conversationId)return;
  const {data:message}=await client.from('direct_messages').select('id,sender_id,body,created_at,profiles(display_name,avatar_url)').eq('id',payload.new.id).single();
  if(message)addMessage(message);
 }).subscribe();
}
function addMessage(m){
 const own=m.sender_id===user.id;if(!own&&chatPeerBlocked(m.sender_id))return;
 const profile=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;
 const name=profile?.display_name||(own?'អ្នក':'មិត្តភក្តិ');
 const avatar=profile?.avatar_url;
 const time=m.created_at?new Date(m.created_at).toLocaleTimeString('km-KH',{hour:'2-digit',minute:'2-digit'}):'';
 const d=document.createElement('article');
 d.className='dm-message-row'+(own?' is-mine':'');
 const face=avatar?'<img src="'+escapePostHtml(avatar)+'" alt="">':escapePostHtml((name||'N').slice(0,1).toUpperCase());
 d.innerHTML=(own?'':'<span class="dm-avatar">'+face+'</span>')+
  '<div class="dm-message-content"><div class="dm-message-meta">'+(own?'':('<b>'+escapePostHtml(name)+'</b>'))+'<time>'+escapePostHtml(time)+'</time></div>'+
  '<div class="bubble">'+escapePostHtml(m.body||'')+'</div>'+(own?'<small class="dm-message-state">✓ បានផ្ញើ</small>':'')+'</div>';
 $('messages').appendChild(d);$('messages').scrollTop=$('messages').scrollHeight;
}
initDirectChatMenu();
if($('messageForm'))$('messageForm').onsubmit=async e=>{
 e.preventDefault();if(!client||!user||!activeConversationId)return;if(chatPeerBlocked()){updateChatBlockState();return;}
 const body=$('messageInput').value.trim();if(!body)return;
 const conversationId=activeConversationId;
 const {error}=await client.from('direct_messages').insert({conversation_id:conversationId,sender_id:user.id,body});
 if(error){$('chatMessage').textContent=error.message;return;}
 $('messageInput').value='';
 client.functions.invoke('send-push-notification',{body:{type:'direct_message',conversation_id:conversationId}}).then(({error})=>{if(error)console.warn('Push send failed:',error)});
};;

function getSetting(name,fallback){try{const v=localStorage.getItem('nan_party_'+name);return v===null?fallback:JSON.parse(v)}catch(e){return fallback}}
function saveSetting(name,value){try{localStorage.setItem('nan_party_'+name,JSON.stringify(value))}catch(e){}}
function applySettings(){
 const light=!!getSetting('lightMode',false);
 document.body.classList.toggle('settings-light-mode',light);
 if($('settingAutoMic'))$('settingAutoMic').checked=!!getSetting('autoMic',true);
 if($('settingMuteSound'))$('settingMuteSound').checked=!!getSetting('muteSound',false);
 if($('settingLightMode'))$('settingLightMode').checked=light;
}
function accountLocationEnabled(){return user?.user_metadata?.location_enabled===true}
function updateLocationSettingUI(){
 const toggle=$('settingAccountLocation');
 const status=$('settingLocationStatus');
 if(toggle)toggle.checked=accountLocationEnabled();
 if(status)status.textContent=accountLocationEnabled()?'បានបើកសម្រាប់គណនីនេះ':'បានបិទសម្រាប់គណនីនេះ';
}
async function setAccountLocationEnabled(enabled){
 if(!user||!client)return;
 if(enabled){
  if(!navigator.geolocation){toast('Browser នេះមិនគាំទ្រ Location');updateLocationSettingUI();return}
  navigator.geolocation.getCurrentPosition(async()=>{
   const {data,error}=await client.auth.updateUser({data:{location_enabled:true}});
   if(error){toast('រក្សាការកំណត់មិនបាន៖ '+error.message);updateLocationSettingUI();return}
   user=data.user||user;updateLocationSettingUI();toast('បានបើក Location សម្រាប់គណនីនេះ 💜');
  },err=>{
   updateLocationSettingUI();
   toast(err.code===1?'សូមអនុញ្ញាត Location ក្នុង Browser Settings។':'មិនអាចទទួល Location បានទេ');
  },{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
 }else{
  const {data,error}=await client.auth.updateUser({data:{location_enabled:false}});
  if(error){toast('រក្សាការកំណត់មិនបាន៖ '+error.message);updateLocationSettingUI();return}
  user=data.user||user;updateLocationSettingUI();toast('បានបិទ Location សម្រាប់គណនីនេះ');
 }
}
function openSettings(){
 if(!user){page('auth');toast('សូម Login មុនបើក Settings');return}
 $('settingsName').textContent=user.user_metadata?.display_name||user.email?.split('@')[0]||'NAN Friend';
 $('settingsEmail').textContent=user.email||'';
 const av=user.user_metadata?.avatar_url;
 $('settingsAvatar').innerHTML=av?'<img src="'+escapeVoiceText(av)+'" alt="">':escapeVoiceText(($('settingsName').textContent||'N').slice(0,1).toUpperCase());
 updateNotificationButton();applySettings();updateLocationSettingUI();$('settingsOverlay').classList.remove('hidden');
}

async function openNanAdminPanel(){
 if(!client||!user){toast('សូម Login ជាមុន');return;}
 $('settingsOverlay')?.classList.add('hidden');
 let panel=$('nanAdminOverlay');
 if(!panel){panel=document.createElement('div');panel.id='nanAdminOverlay';panel.className='nan-admin-overlay';panel.innerHTML='<section class="nan-admin-panel"><header><div><small>NAN PARTY · SUPER ADMIN</small><h2>🛡️ Admin Panel</h2></div><button type="button" id="nanAdminClose">×</button></header><div class="nan-admin-stats" id="nanAdminStats"></div><div class="nan-admin-toolbar"><b>📩 User Reports</b><button type="button" id="nanAdminRefresh">↻ Refresh</button></div><div id="nanAdminReports" class="nan-admin-reports"><p>កំពុងពិនិត្យសិទ្ធិ Admin...</p></div></section>';document.body.appendChild(panel);panel.querySelector('#nanAdminClose').onclick=()=>panel.remove();panel.querySelector('#nanAdminRefresh').onclick=loadNanAdminReports;}
 panel.hidden=false;await loadNanAdminReports();
}
async function loadNanAdminReports(){
 const box=$('nanAdminReports');if(!box)return;box.innerHTML='<p>កំពុងទាញ Reports...</p>';
 try{
  const {data:allowed,error:authError}=await client.rpc('nan_is_admin');
  if(authError)throw new Error('មិនអាចពិនិត្យសិទ្ធិ Admin បាន៖ '+authError.message);
  if(allowed!==true){box.innerHTML='<p class="nan-admin-empty">⛔ គណនីនេះមិនមានសិទ្ធិ Super Admin ទេ។</p>';return;}
  const {data,error}=await client.from('user_reports').select('id,reporter_id,reported_id,reason,status,created_at').order('created_at',{ascending:false}).limit(100);
  if(error)throw error;
  const rows=data||[];const pending=rows.filter(x=>(x.status||'pending')==='pending').length;
  $('nanAdminStats').innerHTML='<div><b>'+rows.length+'</b><small>All Reports</small></div><div><b>'+pending+'</b><small>Pending</small></div>';
  if(!rows.length){box.innerHTML='<p class="nan-admin-empty">🎉 មិនទាន់មាន Report ទេ។</p>';return;}
  box.innerHTML=rows.map(row=>'<article class="nan-admin-report"><div class="nan-admin-report-top"><b>Report #'+escapePostHtml(String(row.id))+'</b><span>'+escapePostHtml(row.status||'pending')+'</span></div><p>'+escapePostHtml(row.reason||'គ្មានមូលហេតុ')+'</p><small>Reporter: '+escapePostHtml(row.reporter_id)+'<br>Reported: '+escapePostHtml(row.reported_id)+'<br>'+escapePostHtml(row.created_at?new Date(row.created_at).toLocaleString():'')+'</small><div class="nan-admin-report-actions"><button type="button" data-report-status="reviewed" data-report-id="'+escapePostHtml(String(row.id))+'">✓ Reviewed</button><button type="button" data-report-status="resolved" data-report-id="'+escapePostHtml(String(row.id))+'">✓ Resolve</button></div></article>').join('');
  box.querySelectorAll('[data-report-status]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;const {error:updateError}=await client.from('user_reports').update({status:btn.dataset.reportStatus}).eq('id',btn.dataset.reportId);if(updateError){toast('មិនអាច Update Report៖ '+updateError.message);btn.disabled=false;return;}toast('បាន Update Report');await loadNanAdminReports();});
 }catch(error){box.innerHTML='<p class="nan-admin-empty">មិនអាចបើក Admin Panel បាន៖ '+escapePostHtml(error.message||String(error))+'</p>';}
}

if($('settingsBtn'))$('settingsBtn').onclick=openSettings;
if($('openNanAdminPanel'))$('openNanAdminPanel').onclick=openNanAdminPanel;
if($('settingsProfileBtn'))$('settingsProfileBtn').onclick=openSettings;
if($('settingsClose'))$('settingsClose').onclick=()=>$('settingsOverlay').classList.add('hidden');
if($('settingsDone'))$('settingsDone').onclick=()=>$('settingsOverlay').classList.add('hidden');
$('settingsOverlay').addEventListener('click',e=>{if(e.target===$('settingsOverlay'))$('settingsOverlay').classList.add('hidden')});
$('settingAutoMic').onchange=e=>saveSetting('autoMic',e.target.checked);
$('settingMuteSound').onchange=e=>saveSetting('muteSound',e.target.checked);
$('settingLightMode').onchange=e=>{saveSetting('lightMode',e.target.checked);applySettings()};
$('settingAccountLocation').onchange=e=>setAccountLocationEnabled(e.target.checked);
if($('settingsNotifications'))$('settingsNotifications').onclick=async()=>{
 if(!('Notification'in window)){toast('Browser នេះមិនគាំទ្រ Notification');return}
 if(Notification.permission==='denied'){toast('សូមបើក Notification ក្នុង Chrome Site settings');updateNotificationButton();return}
 const permission=await Notification.requestPermission();
 updateNotificationButton();
 if(permission==='granted'){
  await registerFcmToken();
  toast('បានបើក Notification ហើយ');
  if('serviceWorker'in navigator){try{const reg=await navigator.serviceWorker.ready;await reg.showNotification('NANORA',{body:'ការជូនដំណឹងបានបើករួចរាល់ 🔔',icon:'./assets/nan-party-play-store-icon.svg',tag:'nan-welcome'})}catch(e){}}
 }else toast('មិនទាន់អនុញ្ញាត Notification');
};
applySettings();
if($('logoutBtn'))$('logoutBtn').onclick=async()=>{stopOnlinePresence();if(client)await client.auth.signOut();user=null;updateProfile();page('auth')};
if(client){client.auth.onAuthStateChange((event,session)=>{if(session?.user){const changed=user?.id!==session.user.id;user=session.user;updateProfile();if(changed){startNotificationListener();startBanListener();startOnlinePresence();if($('discover').classList.contains('active')||$('partychat').classList.contains('active'))refreshFeeds()}}else if(event==='SIGNED_OUT'&&user){if(notificationChannel){client.removeChannel(notificationChannel);notificationChannel=null}user=null;stopOnlinePresence();if(banChannel){client.removeChannel(banChannel);banChannel=null}updateProfile();page('auth')}});client.auth.getSession().then(async({data,error})=>{if(error)throw error;if(data.session?.user){user=data.session.user;updateProfile();if(await checkMyBan())return;try{await ensureProfile();startNotificationListener();if(Notification.permission==='granted')registerFcmToken();startBanListener();startOnlinePresence();page('home')}catch(err){console.warn('Profile initialization failed:',err);const detail=String(err?.message||err||'Unknown error');const msg='Profile មិនអាចទាញបាន៖ '+detail;$('authMessage').textContent=msg;toast(msg)}}}).catch(err=>{console.warn('Session restore failed:',err);recoverInvalidRefreshToken(err)})}
else {if($('loginTop'))$('loginTop').textContent='ចូលគណនី';}



 // Party Room Music bottom sheet (Cloud Music / Play List / Add Music).
 const partyMusicCatalog=[
  {id:'khmer-sad-1',title:'ជម្រើសបទសេដពិរោះៗថ្មីៗ 2026',artist:'ពិភព Music',note:'Khmer Sad Playlist',video:'gaMXvEc43Gc'},
  {id:'khmer-sad-2',title:'Sad Love Songs Playlist 2026',artist:'L-Veng',note:'Khmer Sad Collection',video:'Lq8-QyLkt20'},
  {id:'viet-ballad-1',title:'Top Ballad Việt Tâm Trạng 2026',artist:'NhacPro Tuyển Chọn',note:'Vietnamese Sad Ballad',video:'UOUj2v2p1D4'},
  {id:'viet-ballad-2',title:'Top Ballad Việt Tâm Trạng 2026 · Vol. 2',artist:'NhacPro Tuyển Chọn',note:'Vietnamese Sad Ballad',video:'a2c2Nk1P9WE'}
 ];
 let partyMusicTab='cloud';
 function openPartyMusicSheet(){
  const panel=$('voicePanel');if(!panel)return;
  let sheet=$('partyMusicSheet');
  if(!sheet){
   sheet=document.createElement('div');sheet.id='partyMusicSheet';sheet.className='party-music-overlay';
   sheet.innerHTML='<div class="party-music-backdrop" data-music-close></div><section class="party-music-sheet" role="dialog" aria-modal="true" aria-label="Party Music"><button class="party-music-handle" type="button" aria-label="បិទ" data-music-close><span></span></button><nav class="party-music-tabs"><button type="button" data-party-music-tab="cloud">Cloud Music</button><button type="button" data-party-music-tab="playlist">Play List</button><button type="button" data-party-music-tab="add">Add Music</button></nav><label class="party-music-search"><span>⌕</span><input id="partyMusicSearch" type="search" placeholder="Please enter song name" autocomplete="off"></label><div id="partyMusicResults" class="party-music-results"></div><section id="partyMusicNowPlaying" class="party-music-now" hidden><label class="party-music-volume"><span>🔉</span><input data-now-volume type="range" min="0" max="100" value="70"><span>🔊</span></label><div class="party-music-now-row"><button type="button" data-now-toggle>▶</button><div class="party-music-now-copy"><b data-now-title>Music</b><small>Party Room · ស្តាប់ជាមួយគ្នា</small></div><span class="party-music-repeat">⟳</span><span class="party-music-speaker">◖))</span></div><input class="party-music-seek" data-now-seek type="range" min="0" max="1" value="0"><div class="party-music-times"><span data-now-elapsed>00:00</span><span data-now-duration>00:00</span></div></section></section>';
   panel.appendChild(sheet);
   bindPartyMusicPlayerControls(sheet);
   sheet.addEventListener('click',async e=>{
    if(e.target.closest('[data-music-close]')){sheet.remove();return;}
    const tab=e.target.closest('[data-party-music-tab]');
    if(tab){partyMusicTab=tab.dataset.partyMusicTab;renderPartyMusicSheet();return;}
    const add=e.target.closest('[data-party-music-add]');
    if(add){if(!user||!isCurrentVoiceUserSeated()){toast('សូមឡើងអង្គុយលើកៅអីសិន ទើបអាចបន្ថែមបទបាន');return}const track=partyMusicCatalog.find(t=>t.id===add.dataset.partyMusicAdd);if(track){add.disabled=true;try{await saveNanoraRoomMusic({video_id:track.video,audio_url:null,title:track.title,position_seconds:0,is_playing:false,started_at:null});partyMusicTab='playlist';renderPartyMusicSheet()}catch(err){toast('បន្ថែមបទមិនបាន៖ '+(err.message||'សូមសាកម្ដងទៀត'));add.disabled=false}}return;}
    if(e.target.closest('#partyMp3Upload')){(async()=>{const file=sheet.querySelector('#partyMp3File')?.files?.[0],status=sheet.querySelector('#partyMp3Status'),upload=sheet.querySelector('#partyMp3Upload');if(!file){if(status)status.textContent='សូមជ្រើសរើស MP3 ជាមុន';return}if(!file.name.toLowerCase().endsWith('.mp3')||file.size>20*1024*1024){if(status)status.textContent='សូមប្រើ MP3 ដែលមានទំហំក្រោម 20MB';return}if(!client||!user){if(status)status.textContent='សូម Login ជាមុន';return}const activeRoomId=currentVoiceRoomId&&liveRoom?String(currentVoiceRoomId):'';if(!activeRoomId){if(status)status.textContent='សូមចូល Party Room និងភ្ជាប់សំឡេងជាមុន';return}upload.disabled=true;if(status)status.textContent='កំពុងភ្ជាប់ Music ទៅ Party Room...';try{if(String(nanoraRoomMusicRoomId||'')!==activeRoomId)await startNanoraRoomMusic(activeRoomId);if(String(nanoraRoomMusicRoomId||'')!==activeRoomId)throw new Error('ភ្ជាប់ Music ទៅ Party Room មិនបាន');if(status)status.textContent='កំពុងបញ្ចូលបទ...';const safe=file.name.replace(/[^\\w.\\-]/g,'_'),path=activeRoomId+'/'+user.id+'/'+Date.now()+'-'+safe;const up=await client.storage.from('room-music').upload(path,file,{contentType:'audio/mpeg',upsert:false});if(up.error)throw up.error;const pub=client.storage.from('room-music').getPublicUrl(path);const title=(sheet.querySelector('#partyMp3Title')?.value||file.name.replace(/\\.mp3$/i,'')).trim();await saveNanoraRoomMusic({video_id:null,audio_url:pub.data.publicUrl,title:title||'MP3 Music',position_seconds:0,is_playing:true,started_at:new Date().toISOString()});if(status)status.textContent='បានបញ្ចូល MP3 ជោគជ័យ ✓';partyMusicTab='playlist';renderPartyMusicSheet()}catch(err){if(status)status.textContent='បញ្ចូលមិនបាន៖ '+(err.message||'សូមសាកម្ដងទៀត');upload.disabled=false}})();return;}
    if(e.target.closest('[data-music-scan-more]')){const area=sheet.querySelector('.party-music-upload');if(area)area.scrollIntoView({behavior:'smooth',block:'center'});return;}
   });
   sheet.querySelector('#partyMusicSearch').addEventListener('input',renderPartyMusicSheet);
  }
  renderPartyMusicSheet();
 }

 function musicTimeLabel(sec){sec=Math.max(0,Math.floor(Number(sec)||0));return Math.floor(sec/60).toString().padStart(2,'0')+':'+(sec%60).toString().padStart(2,'0')}
 function updatePartyMusicPlayerUI(){
  const sheet=$('partyMusicSheet');if(!sheet)return;const st=nanoraRoomMusicState,active=!!(st?.audio_url||st?.video_id),audio=!!st?.audio_url;
  const panel=sheet.querySelector('#partyMusicNowPlaying');if(!panel)return;panel.hidden=!active;if(!active)return;
  const title=panel.querySelector('[data-now-title]'),play=panel.querySelector('[data-now-toggle]'),seek=panel.querySelector('[data-now-seek]'),elapsed=panel.querySelector('[data-now-elapsed]'),duration=panel.querySelector('[data-now-duration]'),vol=panel.querySelector('[data-now-volume]');
  if(title)title.textContent=st.title||'Music';if(play)play.textContent=st.is_playing?'Ⅱ':'▶';
  let cur=0,dur=0,volume=.7;if(audio&&nanoraRoomAudioPlayer){cur=nanoraRoomAudioPlayer.currentTime||nanoraMusicPosition(st);dur=Number.isFinite(nanoraRoomAudioPlayer.duration)?nanoraRoomAudioPlayer.duration:0;volume=nanoraRoomAudioPlayer.volume}
  else if(nanoraRoomMusicPlayer){try{cur=nanoraRoomMusicPlayer.getCurrentTime?.()||nanoraMusicPosition(st);dur=nanoraRoomMusicPlayer.getDuration?.()||0;volume=(nanoraRoomMusicPlayer.getVolume?.()??70)/100}catch(e){}}
  if(seek){seek.max=String(Math.max(1,Math.floor(dur||1)));if(document.activeElement!==seek)seek.value=String(Math.min(cur,Number(seek.max)))}
  if(elapsed)elapsed.textContent=musicTimeLabel(cur);if(duration)duration.textContent=musicTimeLabel(dur);if(vol&&document.activeElement!==vol)vol.value=String(Math.round(volume*100));
 }
 function bindPartyMusicPlayerControls(sheet){
  const panel=sheet.querySelector('#partyMusicNowPlaying');if(!panel||panel.dataset.bound)return;panel.dataset.bound='1';
  panel.addEventListener('click',async e=>{const toggle=e.target.closest('[data-now-toggle]');if(!toggle)return;const st=nanoraRoomMusicState;if(!st)return;const pos=st.audio_url?(nanoraRoomAudioPlayer?.currentTime??nanoraMusicPosition(st)):(nanoraRoomMusicPlayer?.getCurrentTime?.()??nanoraMusicPosition(st));const nextPlaying=!st.is_playing;try{if(st.audio_url&&nanoraRoomAudioPlayer){nanoraRoomAudioPlayer.currentTime=Math.max(0,pos);if(nextPlaying){const p=nanoraRoomAudioPlayer.play();if(p?.catch)p.catch(()=>toast('សូមចុច ▶ ម្ដងទៀត ដើម្បីអនុញ្ញាតសំឡេង'));}else nanoraRoomAudioPlayer.pause()}else if(st.video_id&&nanoraRoomMusicPlayer){nanoraRoomMusicPlayer.seekTo(Math.max(0,pos),true);if(nextPlaying)nanoraRoomMusicPlayer.playVideo();else nanoraRoomMusicPlayer.pauseVideo()}else if(st.video_id){toast('Player កំពុងត្រៀមរួច សូមចុច ▶ ម្ដងទៀត');return}await saveNanoraRoomMusic({video_id:st.video_id||null,audio_url:st.audio_url||null,title:st.title||'Music',position_seconds:Math.max(0,pos),is_playing:nextPlaying,started_at:nextPlaying?new Date().toISOString():null})}catch(err){toast('ចាក់បទមិនបាន៖ '+(err.message||'សូមសាកម្ដងទៀត'))}});
  panel.querySelector('[data-now-seek]').addEventListener('change',e=>{const v=Number(e.target.value)||0;if(nanoraRoomMusicState?.audio_url&&nanoraRoomAudioPlayer)nanoraRoomAudioPlayer.currentTime=v;else nanoraRoomMusicPlayer?.seekTo?.(v,true)});
  panel.querySelector('[data-now-volume]').addEventListener('input',e=>{const v=(Number(e.target.value)||0)/100;if(nanoraRoomMusicState?.audio_url&&nanoraRoomAudioPlayer)nanoraRoomAudioPlayer.volume=v;else nanoraRoomMusicPlayer?.setVolume?.(v*100)});
 }
 function renderPartyMusicSheet(){
  const sheet=$('partyMusicSheet');if(!sheet)return;
  sheet.querySelectorAll('[data-party-music-tab]').forEach(b=>b.classList.toggle('active',b.dataset.partyMusicTab===partyMusicTab));
  const q=(sheet.querySelector('#partyMusicSearch')?.value||'').trim().toLowerCase();
  const results=sheet.querySelector('#partyMusicResults');
  updatePartyMusicPlayerUI();
  if(partyMusicTab==='add'){
   const isOwner=!!user&&isCurrentVoiceUserSeated();
   const filtered=partyMusicCatalog.filter(t=>(t.title+' '+t.artist+' '+t.note).toLowerCase().includes(q));
   results.innerHTML=(filtered.length?filtered.map(t=>'<article class="party-music-track"><span class="party-music-note">♫</span><span class="party-music-track-copy"><b>'+escapePostHtml(t.title)+'</b><small>'+escapePostHtml(t.artist)+'</small></span>'+(isOwner?'<button type="button" data-party-music-add="'+t.id+'">＋</button>':'<small>សូមអង្គុយលើកៅអីសិន</small>')+'</article>').join(''):'<div class="party-music-empty">រកមិនឃើញបទចម្រៀងទេ</div>')+'<button type="button" class="party-music-scan-more" data-music-scan-more>Scan More</button>'+(isOwner?'<div class="party-music-upload"><b>🎵 បញ្ចូលបទ MP3 ពីទូរស័ព្ទ</b><p>ជ្រើសរើសឯកសារ MP3 (អតិបរមា 20MB)</p><input id="partyMp3Title" type="text" maxlength="100" placeholder="ឈ្មោះបទចម្រៀង (មិនបាច់ក៏បាន)"><input id="partyMp3File" type="file" accept="audio/mpeg,.mp3,audio/mp3"><button type="button" id="partyMp3Upload">⬆ បញ្ចូល MP3</button><small id="partyMp3Status"></small></div>':'<div class="party-music-empty">សមាជិកដែលអង្គុយលើកៅអីអាចបន្ថែមបទចម្រៀងបាន 🔒</div>');return;
  }
  if(partyMusicTab==='playlist'){
   const st=nanoraRoomMusicState;
   const has=!!(st?.audio_url||st?.video_id);
   results.innerHTML=has?'<article class="party-music-track"><span class="party-music-note">♫</span><span class="party-music-track-copy"><b>'+escapePostHtml(st.title||'Music')+'</b><small>'+(st.audio_url?'MP3 · Party shared playlist':'Cloud Music · Party shared playlist')+'</small></span><span class="party-music-cloud">✓</span></article>':'<div class="party-music-empty"><div>♫</div><span>Empty Play List</span></div>';return;
  }
  const filtered=partyMusicCatalog.filter(t=>(t.title+' '+t.artist+' '+t.note).toLowerCase().includes(q));
  const canAdd=!!user&&isCurrentVoiceUserSeated();results.innerHTML=filtered.map(t=>'<article class="party-music-track"><span class="party-music-note">♫</span><span class="party-music-track-copy"><b>'+escapePostHtml(t.title)+'</b><small>'+escapePostHtml(t.artist)+' · '+escapePostHtml(t.note)+'</small></span>'+(canAdd?'<button type="button" data-party-music-add="'+t.id+'">＋</button>':'<small>សូមអង្គុយលើកៅអីសិន</small>')+'</article>').join('')||'<div class="party-music-empty">រកមិនឃើញបទចម្រៀងទេ</div>';
 }
 // NANORA Music: official YouTube embeds; playback starts after a user tap.
 const NANORA_MUSIC_TRACKS={
  sad:[
   {title:'ជម្រើសបទសេដពិរោះៗថ្មីៗ 2026',artist:'ពិភព Music',video:'gaMXvEc43Gc',note:'Khmer Sad Playlist'},
   {title:'Sad Love Songs Playlist 2026',artist:'L-Veng',video:'Lq8-QyLkt20',note:'Khmer Sad Collection'}
  ],
  vietnam:[
   {title:'Top Ballad Việt Tâm Trạng 2026',artist:'NhacPro Tuyển Chọn',video:'UOUj2v2p1D4',note:'Vietnamese Sad Ballad'},
   {title:'Top Ballad Việt Tâm Trạng 2026 · Vol. 2',artist:'NhacPro Tuyển Chọn',video:'a2c2Nk1P9WE',note:'Vietnamese Sad Ballad'}
  ]
 };
 let nanoraMusicCategory='sad';
 function renderNanoraMusic(category='sad'){
  nanoraMusicCategory=category;
  const list=$('musicTrackList');if(!list)return;
  document.querySelectorAll('[data-music-category]').forEach(b=>b.classList.toggle('selected',b.dataset.musicCategory==='sad'));
  if($('musicListTitle'))$('musicListTitle').textContent='បទសេដថ្មីៗ SAD';
  list.innerHTML=NANORA_MUSIC_TRACKS.sad.map(t=>'<div class="music-track"><span class="music-track-play">♫</span><span class="music-track-copy"><b>'+escapePostHtml(t.title)+'</b><small>'+escapePostHtml(t.artist)+' · '+escapePostHtml(t.note)+'</small></span><span class="music-track-more">♫</span></div>').join('');
 }
 document.querySelectorAll('[data-music-category]').forEach(b=>b.addEventListener('click',()=>renderNanoraMusic('sad')));
 renderNanoraMusic('sad');

})();
