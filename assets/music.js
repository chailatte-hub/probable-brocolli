/* Background song: a small "♪" control in the navigation plays the song from YouTube.
   Nothing loads until the visitor presses play. While playing, the official player sits
   as a tiny card in the corner (YouTube requires it to stay visible). */
(() => {
  const SONG = { title: 'Please', artist: 'Lee Sora', youtube: 'vrEjAjj_lzA' };   // ← YouTube video id
  if (!SONG.youtube) return;
  const nav = document.querySelector('.tools');
  if (!nav) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'music'; btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = `<span class="note" aria-hidden="true">♪</span> ${SONG.title} — ${SONG.artist}`;
  nav.prepend(btn);
  const card = document.createElement('div');
  card.className = 'music-card'; card.innerHTML = '<div id="yt"></div>';
  document.body.appendChild(card);

  let player = null, ready = false, wantPlay = false;
  const setState = on => { btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('on', on); card.classList.toggle('on', on); };
  function load() {
    if (window.YT && YT.Player) return make();
    window.onYouTubeIframeAPIReady = make;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function make() {
    player = new YT.Player('yt', {
      width: 160, height: 90, videoId: SONG.youtube,
      playerVars: { autoplay: 1, controls: 0, loop: 1, playlist: SONG.youtube, playsinline: 1, modestbranding: 1, rel: 0 },
      events: {
        onReady: () => { ready = true; if (wantPlay) player.playVideo(); },
        onStateChange: e => setState(e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING),
      },
    });
  }
  btn.addEventListener('click', () => {
    if (!player) { wantPlay = true; setState(true); load(); return; }
    if (!ready) return;
    const playing = player.getPlayerState() === YT.PlayerState.PLAYING;
    playing ? player.pauseVideo() : player.playVideo();
  });
})();
