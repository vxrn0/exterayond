import {createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import {i18n} from '@lib/langPack';
import IS_CALL_SUPPORTED from '@environment/callSupport';
import IS_GROUP_CALL_SUPPORTED from '@environment/groupCallSupport';
import IS_CONFERENCE_CALL_SUPPORTED from '@environment/conferenceCallSupport';
import IS_WEBRTC_SUPPORTED from '@environment/webrtcSupport';
import IS_RTP_SCRIPT_TRANSFORM_SUPPORTED from '@environment/rtpScriptTransformSupport';
import {IS_CHROMIUM, IS_FIREFOX, IS_SAFARI} from '@environment/userAgent';
import {toastNew} from '@components/toast';
import styles from './exterayondCallDiagnostics.module.scss';

function detectEngine(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if(IS_FIREFOX || (/gecko\//i.test(ua) && !/like gecko/i.test(ua))) return 'Gecko / Firefox';
  if(IS_CHROMIUM) return 'Chromium';
  if(IS_SAFARI) return 'WebKit / Safari';
  return 'Other';
}

interface CapabilityItem {
  label: string;
  supported: boolean;
}

export default function showExterayondCallDiagnosticsPopup() {
  createPopup(() => {
    const [audioInputs, setAudioInputs] = createSignal<MediaDeviceInfo[]>([]);
    const [videoInputs, setVideoInputs] = createSignal<MediaDeviceInfo[]>([]);
    const [selectedMic, setSelectedMic] = createSignal('');
    const [selectedCam, setSelectedCam] = createSignal('');
    const [micTesting, setMicTesting] = createSignal(false);
    const [micLevel, setMicLevel] = createSignal(0);
    const [camTesting, setCamTesting] = createSignal(false);

    let micStream: MediaStream | undefined;
    let camStream: MediaStream | undefined;
    let audioCtx: AudioContext | undefined;
    let rafId: number | undefined;
    let videoEl: HTMLVideoElement | undefined;

    const capabilities: CapabilityItem[] = [
      {label: `Engine: ${detectEngine()}`, supported: true},
      {label: 'WebRTC (RTCPeerConnection)', supported: IS_WEBRTC_SUPPORTED},
      {label: '1-on-1 P2P Calls (E2EE)', supported: IS_CALL_SUPPORTED},
      {label: 'Group Voice & Video Calls', supported: IS_GROUP_CALL_SUPPORTED},
      {label: 'Conference Calls (TdE2E)', supported: IS_CONFERENCE_CALL_SUPPORTED},
      {label: 'RTCRtpScriptTransform', supported: IS_RTP_SCRIPT_TRANSFORM_SUPPORTED},
      {label: 'Screen Share (getDisplayMedia)', supported: !!navigator.mediaDevices?.getDisplayMedia},
      {label: 'Noise Suppression (AudioWorklet)', supported: typeof AudioWorkletNode !== 'undefined'},
      {label: 'Opus DRED (WebAssembly)', supported: typeof WebAssembly !== 'undefined'}
    ];

    const loadDevices = async() => {
      if(!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        setAudioInputs(list.filter((d) => d.kind === 'audioinput'));
        setVideoInputs(list.filter((d) => d.kind === 'videoinput'));
      } catch{}
    };

    const stopMicTest = () => {
      if(rafId !== undefined) {
        cancelAnimationFrame(rafId);
        rafId = undefined;
      }
      micStream?.getTracks().forEach((t) => t.stop());
      micStream = undefined;
      if(audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = undefined;
      }
      setMicTesting(false);
      setMicLevel(0);
    };

    const stopCamTest = () => {
      camStream?.getTracks().forEach((t) => t.stop());
      camStream = undefined;
      if(videoEl) videoEl.srcObject = null;
      setCamTesting(false);
    };

    const toggleMicTest = async() => {
      if(micTesting()) {
        stopMicTest();
        return;
      }
      if(!navigator.mediaDevices?.getUserMedia) {
        toastNew({langPackKey: 'Exterayond.Calls.DeviceDenied'});
        return;
      }
      try {
        const constraint = selectedMic() ? {deviceId: {exact: selectedMic()}} : true;
        micStream = await navigator.mediaDevices.getUserMedia({audio: constraint, video: false});
        audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(micStream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        setMicTesting(true);
        void loadDevices();

        const tick = () => {
          if(!micStream) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for(let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 140) * 100)));
          rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch{
        stopMicTest();
        toastNew({langPackKey: 'Exterayond.Calls.DeviceDenied'});
      }
    };

    const toggleCamTest = async() => {
      if(camTesting()) {
        stopCamTest();
        return;
      }
      if(!navigator.mediaDevices?.getUserMedia) {
        toastNew({langPackKey: 'Exterayond.Calls.DeviceDenied'});
        return;
      }
      try {
        const constraint = selectedCam() ? {deviceId: {exact: selectedCam()}} : true;
        camStream = await navigator.mediaDevices.getUserMedia({video: constraint, audio: false});
        setCamTesting(true);
        void loadDevices();
        queueMicrotask(() => {
          if(videoEl && camStream) videoEl.srcObject = camStream;
        });
      } catch{
        stopCamTest();
        toastNew({langPackKey: 'Exterayond.Calls.DeviceDenied'});
      }
    };

    onMount(() => {
      void loadDevices();
    });

    onCleanup(() => {
      stopMicTest();
      stopCamTest();
    });

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Calls.Diagnostics')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.grid}>
            <For each={capabilities}>
              {(cap) => (
                <div class={styles.capCard}>
                  <span>{cap.label}</span>
                  <span class={cap.supported ? styles.capOk : styles.capNo}>
                    {cap.supported ? 'OK' : 'N/A'}
                  </span>
                </div>
              )}
            </For>
          </div>
          <div class={styles.field}>
            <label class={styles.label}>{i18n('Exterayond.Calls.Microphone')}</label>
            <select class={styles.select} value={selectedMic()} onChange={(e) => setSelectedMic(e.currentTarget.value)}>
              <option value="">Default microphone</option>
              <For each={audioInputs()}>
                {(d, idx) => <option value={d.deviceId}>{d.label || `Microphone ${idx() + 1}`}</option>}
              </For>
            </select>
          </div>
          <div class={styles.field}>
            <label class={styles.label}>{i18n('Exterayond.Calls.Camera')}</label>
            <select class={styles.select} value={selectedCam()} onChange={(e) => setSelectedCam(e.currentTarget.value)}>
              <option value="">Default camera</option>
              <For each={videoInputs()}>
                {(d, idx) => <option value={d.deviceId}>{d.label || `Camera ${idx() + 1}`}</option>}
              </For>
            </select>
          </div>
          <div class={styles.actions}>
            <button
              type="button"
              class={`${styles.btn} ${micTesting() ? styles.btnActive : ''}`}
              onClick={() => { void toggleMicTest(); }}
            >
              {i18n(micTesting() ? 'Exterayond.Calls.StopMic' : 'Exterayond.Calls.TestMic')}
            </button>
            <button
              type="button"
              class={`${styles.btn} ${camTesting() ? styles.btnActive : ''}`}
              onClick={() => { void toggleCamTest(); }}
            >
              {i18n(camTesting() ? 'Exterayond.Calls.StopCam' : 'Exterayond.Calls.TestCam')}
            </button>
          </div>
          <Show when={micTesting()}>
            <div class={styles.meterTrack} aria-label="Microphone level">
              <div class={styles.meterFill} style={{width: `${micLevel()}%`}} />
            </div>
          </Show>
          <Show when={camTesting()}>
            <video ref={videoEl} class={styles.preview} autoplay playsinline muted />
          </Show>
          <div class={styles.note}>{i18n('Exterayond.Calls.DiagnosticsNote')}</div>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Close" cancel />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}
