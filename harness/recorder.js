const $ = id => document.getElementById(id);
const token = document.querySelector('meta[name="gate-token"]').content;
let stream, recorder, runId, frameTimer, stopTimer, chunks = [], pending = new Set(), captureBusy = false;
let frameCount = 0, uploadError = false, startedAt, stopped = false;
async function post(route, body, type = 'application/json') {
  const result = await fetch(route, { method: 'POST', headers: { 'Content-Type': type, 'X-Gate-Token': token }, body: type === 'application/json' ? JSON.stringify(body) : body });
  const data = await result.json();
  if (!result.ok) throw Error(data.error || '保存失败');
  return data;
}
function event(name, details = {}) { return post(`/api/runs/${runId}/events`, { name, elapsedMs: Math.round(performance.now() - startedAt), ...details }); }
function track(promise) {
  pending.add(promise);
  promise.catch(error => { uploadError = true; $('status').textContent = `证据写入失败，不能验收：${error.message}`; }).finally(() => pending.delete(promise));
  return promise;
}
async function sample() {
  if (captureBusy || !stream?.active) return;
  captureBusy = true;
  try {
    const video = $('preview');
    if (!video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw Error('无法读取共享帧');
    const saved = await post(`/api/runs/${runId}/frame`, png, 'image/png');
    frameCount++;
    await event('frame', { file: saved.file });
  } finally { captureBusy = false; }
}
function stop() {
  if (stopped) return;
  stopped = true; clearInterval(frameTimer); clearTimeout(stopTimer);
  $('stop').disabled = true;
  if (recorder?.state === 'recording') recorder.stop();
  stream?.getTracks().forEach(track => track.stop());
}
$('start').addEventListener('click', async () => {
  $('start').disabled = true;
  stopped = false; chunks = []; frameCount = 0; uploadError = false;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10, displaySurface: 'monitor' }, audio: false });
    const videoTrack = stream.getVideoTracks()[0];
    const settings = videoTrack.getSettings();
    if (settings.displaySurface !== 'monitor') throw Error('本次不是整屏共享。请选择整个显示器。');
    const metadata = { browser: navigator.userAgent, displaySurface: settings.displaySurface,
      settings, screen: { width: screen.width, height: screen.height, dpr: devicePixelRatio } };
    runId = (await post('/api/runs', metadata)).id;
    startedAt = performance.now();
    $('preview').srcObject = stream;
    await $('preview').play();
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(value => MediaRecorder.isTypeSupported(value));
    if (!mime) throw Error('浏览器不支持 WebM 录制');
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_000_000 });
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = error => { uploadError = true; $('status').textContent = `录制失败：${error.error?.message || '未知错误'}`; stop(); };
    recorder.onstop = async () => {
      try {
        await Promise.allSettled([...pending]);
        await post(`/api/runs/${runId}/video`, new Blob(chunks, { type: mime }), 'video/webm');
        await event('stopped', { frames: frameCount, uploadError });
        if (!uploadError) $('status').textContent = `证据已保存：artifacts/${runId}\n${frameCount} 个共享帧及 WebM 录像。结论仍为“未验证”，须对照本机可见性审阅。`;
      } catch (error) { $('status').textContent = `保存失败，不能验收：${error.message}`; }
      finally { $('start').disabled = false; }
    };
    videoTrack.addEventListener('ended', stop, { once: true });
    recorder.start(1000);
    await event('started');
    track(sample());
    frameTimer = setInterval(() => track(sample()), 1000);
    stopTimer = setTimeout(stop, 45000);
    $('stop').disabled = false;
    $('status').textContent = '正在录制（最长 45 秒）。先观察关闭保护的对照，再启动浮窗保护测试。';
    $('details').textContent = JSON.stringify({ runId, ...metadata }, null, 2);
  } catch (error) {
    clearInterval(frameTimer); clearTimeout(stopTimer);
    stream?.getTracks().forEach(track => track.stop());
    $('status').textContent = `未验证：${error.message}`;
    $('start').disabled = false; $('stop').disabled = true;
  }
});
$('stop').addEventListener('click', stop);
window.addEventListener('beforeunload', () => stream?.getTracks().forEach(track => track.stop()));
