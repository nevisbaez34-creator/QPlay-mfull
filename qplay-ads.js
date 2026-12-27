/**
QPlay Ads Plugin v1.3 — qplay-ads.js
Plugin de anuncios VAST para QPlay.js 9.0.2
Parser VAST nativo integrado (sin dependencias externas).

Carga:
  <script src="qplay.mfull.js"></script>
  <script src="qplay-ads.js"></script>

Uso:
  const player = new QPlay('#player', { src: 'video.mp4' });
  await player.ads.request('https://adserver.com/vast.xml');

© Quail Software 2027 · MIT
*/
(function(global){'use strict';
if(!global.QPlay){console.error('[QPlay Ads] QPlay.js no está cargado.');return}

class QPlayVAST{
  static parse(xml,mediaPriority=null){
    const doc=new DOMParser().parseFromString(xml,'text/xml');
    const pe=doc.querySelector('parsererror');if(pe)throw new Error('XML inválido: '+pe.textContent);
    const vast=doc.querySelector('VAST');if(!vast)throw new Error('VAST no válido');
    const ad=vast.querySelector('Ad');if(!ad)throw new Error('No hay anuncios en el VAST');
    const inline=ad.querySelector('InLine');if(inline)return this._parseInline(inline,mediaPriority);
    const wrapper=ad.querySelector('Wrapper');
    if(wrapper){const r=wrapper.querySelector('VASTAdTagURI')?.textContent?.trim();if(r)throw new Error('WRAPPER_REDIRECT:'+r)}
    throw new Error('No hay InLine ni Wrapper válido en el VAST')}
  static _parseInline(inline,mediaPriority=null){
    const title=inline.querySelector('AdTitle')?.textContent||'';
    const description=inline.querySelector('Description')?.textContent||'';
    const advertiser=inline.querySelector('Advertiser')?.textContent||'';
    const creatives=[...inline.querySelectorAll('Creative'),...inline.querySelectorAll('Creatives Creative')];
    const linear=creatives.find(c=>c.querySelector('Linear'));if(!linear)throw new Error('Solo se soporta Linear');
    const linearEl=linear.querySelector('Linear');
    const duration=this.parseDuration(linearEl.querySelector('Duration')?.textContent);
    const skipoffset=this.parseDuration(linearEl.querySelector('SkipOffset')?.textContent);
    const mediaFiles=[...linearEl.querySelectorAll('MediaFile')];
    const mediaFile=this.selectBestMedia(mediaFiles,mediaPriority);if(!mediaFile)throw new Error('No hay MediaFile compatible');
    const mediaUrl=mediaFile.textContent.trim();
    const mediaType=mediaFile.getAttribute('type')||'video/mp4';
    const trackingEvents=[...linearEl.querySelectorAll('TrackingEvents Tracking'),...linearEl.querySelectorAll('Tracking')];
    const tracking={};trackingEvents.forEach(t=>{const e=t.getAttribute('event');if(e)tracking[e]=t.textContent.trim()});
    const clickThrough=linearEl.querySelector('ClickThrough')?.textContent?.trim();
    return{title,description,advertiser,duration,skipoffset,mediaUrl,mediaType,tracking,clickThrough}}
  static parseDuration(str){if(!str)return 0;const p=str.split(':');if(p.length!==3)return 0;return(parseInt(p[0],10)||0)*3600+(parseInt(p[1],10)||0)*60+(parseFloat(p[2])||0)}
  static selectBestMedia(mediaFiles,priority=null){
    const pr=priority||QPlayAds.defaultMediaPriority||[];
    for(const t of pr){const f=mediaFiles.find(m=>m.getAttribute('type')===t);if(f)return f}
    return mediaFiles[0]||null}}

class QPlayAds{
  constructor(player){
    this.player=player;this.enabled=!0;this.current=null;this.isRunning=!1;
    this.config={skipAfter:5,timeout:10000,fallback:'continue',companionSlot:null,mediaPriority:null};
    this._originalSrc=null;this._originalTime=0;
    this._quartiles={25:!1,50:!1,75:!1,100:!1};
    this._skipTimeout=null;this._skipRaf=null;this._progressRaf=null}
  configure(opts){Object.assign(this.config,opts);return this.config}
  async request(vastUrl,type='pre-roll'){
    if(!this.enabled)return null;
    try{
      const xml=await this._fetchVAST(vastUrl);let ad;
      let attempts=0,currentXml=xml;
      while(attempts<3){try{ad=QPlayVAST.parse(currentXml,this.config.mediaPriority);break}catch(err){if(err.message.startsWith('WRAPPER_REDIRECT:')){attempts++;currentXml=await this._fetchVAST(err.message.split(':')[1])}else throw err}}
      if(!ad)throw new Error('No se pudo resolver el VAST tras '+attempts+' redirecciones');
      if(ad.tracking.impression){this._fireTracking(ad.tracking.impression);this.player._emit('ads:impression',{type,trackingUrls:[ad.tracking.impression]})}
      this._originalSrc=this.player.activeElement?.src||this.player.playlist[this.player.currentIndex];
      this._originalTime=this.player.activeElement?.currentTime||0;
      this.current={...ad,type};this.isRunning=!0;
      this._quartiles={25:!1,50:!1,75:!1,100:!1};
      this.player._emit('ads:start',{type});
      await this.player.load(ad.mediaUrl,ad.mediaType);
      if(ad.skipoffset>0)this._setupSkip(ad.skipoffset);
      this._monitorProgress(ad.duration,type);
      return ad;
    }catch(err){
      this.player._emit('ads:error',{type,code:'LOAD_FAILED',message:err.message});
      if(this.config.fallback==='error')throw err;
      if(this.config.fallback==='pause')this.player.pause();
      return null}}
  disable(){this.enabled=!1;this.player._emit('ads:disabled')}
  enable(){this.enabled=!0;this.player._emit('ads:enabled')}
  skip(){if(!this.isRunning||!this.current)return!1;const w=this.player.activeElement?.currentTime||0;this.player._emit('ads:skip',{type:this.current.type,watched:w});this._cleanup();this._resumeContent();return!0}
  getCurrent(){return this.current}
  isRunning(){return this.isRunning}
  destroy(){this._cleanup();this.current=null;this.enabled=!0}
  _fireTracking(url){try{const i=new Image();i.src=url}catch(_){}}
  _setupSkip(skipoffset){
    const el=this.player.activeElement;if(!el)return;
    const check=()=>{if(!this.isRunning||!this.current)return;if(el.currentTime>=skipoffset)this.player._emit('ads:skippable',{type:this.current.type});else this._skipRaf=requestAnimationFrame(check)};
    check()}
  _monitorProgress(duration,type){
    const el=this.player.activeElement;if(!el)return;
    const check=()=>{if(!this.isRunning||!this.current)return;const p=(el.currentTime/duration)*100;
      [25,50,75,100].forEach(q=>{if(p>=q&&!this._quartiles[q]){this._quartiles[q]=!0;this.player._emit('ads:quartile',{type,quartile:q});const k=q===100?'complete':'progress-'+q+'%';if(this.current.tracking[k])this._fireTracking(this.current.tracking[k])}});
      if(p<100)this._progressRaf=requestAnimationFrame(check)};
    check();
    el.addEventListener('ended',()=>{if(this.isRunning&&this.current){this.player._emit('ads:end',{type:this.current.type,duration});this._cleanup();this._resumeContent()}},{once:!0})}
  _cleanup(){this.isRunning=!1;clearTimeout(this._skipTimeout);cancelAnimationFrame(this._skipRaf);cancelAnimationFrame(this._progressRaf);this._skipRaf=null;this._progressRaf=null}
  _resumeContent(){
    if(this._originalSrc&&typeof this._originalSrc==='string'&&this._originalSrc.length>0){
      this.player.load(this._originalSrc).then(()=>{if(this._originalTime>0)this.player.seek(this._originalTime);this.player.play().catch(()=>{})}).catch(()=>{})}
    this._originalSrc=null;this._originalTime=0;this.current=null}
  async _fetchVAST(url){
    const c=new AbortController(),t=setTimeout(()=>c.abort(),this.config.timeout);
    try{const r=await fetch(url,{method:'GET',headers:{'Accept':'application/xml, text/xml'},signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(t)}}}

QPlayAds.defaultMediaPriority=null;
Object.defineProperty(QPlay.prototype,'ads',{configurable:!0,get(){if(!this._ads)this._ads=new QPlayAds(this);return this._ads}});
const origDestroy=QPlay.prototype.destroy;
QPlay.prototype.destroy=function(){if(this._ads)this._ads.destroy();return origDestroy.call(this)};
})(typeof window!=='undefined'?window:globalThis);
