import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LiveKitRoom, RoomAudioRenderer, useTracks, ParticipantTile, TrackToggle, useRoomContext,
  useParticipants, useConnectionState, MediaDeviceMenu, useIsSpeaking, useLocalParticipant,
} from '@livekit/components-react'
import { Track, ScreenSharePresets, VideoPresets, RoomEvent, ConnectionState } from 'livekit-client'
import '@livekit/components-styles'
import { Avatar, Icon } from './ui'
import { sounds } from '../lib/core'
import { getSettings, useSettings } from '../lib/settings'

const SCREEN = { '720p30': ScreenSharePresets.h720fps30, '1080p30': ScreenSharePresets.h1080fps30, '1080p60': ScreenSharePresets.h1080fps30 }
const screenPreset = (q) => {
  const p = SCREEN[q] || ScreenSharePresets.h1080fps30
  return q === '1080p60' ? { resolution: { ...p.resolution, frameRate: 60 }, encoding: { maxBitrate: 6_000_000, maxFramerate: 60 } } : p
}
export function buildRoomOptions(s = getSettings()) {
  return {
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: { echoCancellation: s.echoCancellation, noiseSuppression: s.noiseSuppression, autoGainControl: s.autoGain },
    videoCaptureDefaults: { resolution: (s.cameraQuality === '360p' ? VideoPresets.h360 : VideoPresets.h720).resolution },
    publishDefaults: {
      // qualidade da voz: antes ia no padrão (~32 kbps, soava abafado); agora 64 kbps por padrão
      audioPreset: { maxBitrate: { normal: 32_000, alta: 64_000, maxima: 128_000 }[s.voiceQuality] || 64_000 },
      dtx: s.voiceQuality !== 'maxima', red: true,
      screenShareEncoding: screenPreset(s.screenQuality).encoding,
      videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360],
    },
  }
}
const screenCapture = (s) => ({ audio: true, resolution: screenPreset(s.screenQuality).resolution, contentHint: 'motion', selfBrowserSurface: 'exclude', systemAudio: 'include' })

// Envolve o app inteiro para a chamada continuar ativa enquanto você navega
export function VoiceShell({ voice, livekitUrl, deafened, onLeft, children }) {
  // as opções valem a partir da próxima chamada (mudar no meio derrubaria a conexão)
  const roomOptions = useMemo(() => buildRoomOptions(), [voice?.room])
  return (
    <LiveKitRoom serverUrl={livekitUrl} token={voice?.token} connect={!!voice} audio={true} video={false}
      options={roomOptions} onDisconnected={onLeft} className="room-shell"
      onError={(e) => console.warn(e)}>
      {voice && <RoomAudioRenderer muted={deafened} />}
      {voice && <RoomSounds />}
      {voice && <HotkeyBridge />}
      {children}
    </LiveKitRoom>
  )
}

// Atalho de microfone: liga/desliga o microfone da chamada atual
function HotkeyBridge() {
  const { localParticipant } = useLocalParticipant()
  useEffect(() => {
    const h = (e) => {
      if (e.detail === 'mute' || e.detail === 'mute-off' || e.detail === 'mute-on') {
        const on = e.detail === 'mute' ? !localParticipant.isMicrophoneEnabled : e.detail === 'mute-on'
        localParticipant.setMicrophoneEnabled(on); on ? sounds.join() : sounds.leave()
      }
    }
    window.addEventListener('vubby-voice', h); return () => window.removeEventListener('vubby-voice', h)
  }, [localParticipant])
  return null
}

function RoomSounds() {
  const room = useRoomContext()
  useEffect(() => {
    const j = () => sounds.join(), l = () => sounds.leave()
    room.on(RoomEvent.ParticipantConnected, j).on(RoomEvent.ParticipantDisconnected, l)
    return () => { room.off(RoomEvent.ParticipantConnected, j).off(RoomEvent.ParticipantDisconnected, l) }
  }, [room])
  return null
}

// Quadro de cada pessoa: câmera se estiver ligada, senão o avatar com anel verde quando fala
function PersonTile({ t, profiles }) {
  const camOn = t.publication && !t.publication.isMuted && t.publication.track
  if (camOn) return <ParticipantTile trackRef={t} />
  return <AvatarTile participant={t.participant} profiles={profiles} />
}
function AvatarTile({ participant, profiles }) {
  const speaking = useIsSpeaking(participant)
  const prof = profiles[participant.identity] || { username: participant.name }
  return (
    <div className={'av-tile' + (speaking ? ' speaking' : '')}>
      <div className="av-ring"><Avatar p={prof} size={84} /></div>
      <span className="av-name">{!participant.isMicrophoneEnabled && '🔇 '}{participant.name || prof.display_name || prof.username}</span>
    </div>
  )
}

// Palco: câmeras e telas compartilhadas
export function Stage({ title, onLeave, compact, profiles = {} }) {
  const settings = useSettings()
  const tracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }, { source: Track.Source.ScreenShare, withPlaceholder: false }],
    { onlySubscribed: false },
  )
  const screens = tracks.filter((t) => t.source === Track.Source.ScreenShare)
  const cams = tracks.filter((t) => t.source !== Track.Source.ScreenShare)
  const [focus, setFocus] = useState(null)
  const main = screens.find((s) => s.participant.identity === focus) || screens[0]
  const fsRef = useRef()
  const state = useConnectionState()

  return (
    <div className={'stage' + (compact ? ' compact' : '')} data-lk-theme="default">
      {state !== ConnectionState.Connected && <div className="stage-status">Conectando à sala de voz…</div>}
      {main ? (
        <div className="stage-focus">
          <div className="stage-main" ref={fsRef} onDoubleClick={() => fsRef.current?.requestFullscreen?.()}>
            <ParticipantTile trackRef={main} />
            <span className="stage-hint">Clique duas vezes para tela cheia</span>
          </div>
          <div className="stage-strip">
            {screens.filter((s) => s !== main).map((s) => (
              <div key={s.participant.identity + 's'} className="tile-wrap" onClick={() => setFocus(s.participant.identity)}><ParticipantTile trackRef={s} /></div>
            ))}
            {cams.map((t) => <div key={t.participant.identity} className="tile-wrap"><PersonTile t={t} profiles={profiles} /></div>)}
          </div>
        </div>
      ) : (
        <div className="stage-grid" style={{ '--cols': Math.ceil(Math.sqrt(cams.length || 1)) }}>
          {cams.map((t) => <div key={t.participant.identity} className="tile-wrap"><PersonTile t={t} profiles={profiles} /></div>)}
        </div>
      )}
      <div className="stage-controls">
        <span className="stage-title">{title}</span>
        <div className="ctl"><TrackToggle source={Track.Source.Microphone}>Microfone</TrackToggle><MediaDeviceMenu kind="audioinput" /></div>
        <div className="ctl"><TrackToggle source={Track.Source.Camera}>Câmera</TrackToggle><MediaDeviceMenu kind="videoinput" /></div>
        <div className="ctl"><TrackToggle source={Track.Source.ScreenShare} captureOptions={screenCapture(settings)}>Compartilhar tela</TrackToggle></div>
        <button className="btn danger" onClick={onLeave}>{Icon.leave} Sair</button>
      </div>
    </div>
  )
}

// Painel "Voz conectada" no canto
export function VoicePanel({ title, deafened, setDeafened, onLeave, onOpen }) {
  const state = useConnectionState()
  return (
    <div className="voice-panel">
      <div className="vp-info" onClick={onOpen}>
        <b style={{ color: state === ConnectionState.Connected ? '#22c55e' : '#f59e0b' }}>
          {state === ConnectionState.Connected ? 'Voz conectada' : 'Conectando…'}
        </b>
        <span>{title}</span>
      </div>
      <div className="vp-btns" data-lk-theme="default">
        <TrackToggle source={Track.Source.Microphone} title="Microfone" />
        <button className={'icon-btn' + (deafened ? ' off' : '')} title="Ensurdecer" onClick={() => setDeafened(!deafened)}>🎧</button>
        <button className="icon-btn danger" title="Desconectar" onClick={onLeave}>{Icon.leave}</button>
      </div>
    </div>
  )
}

// Lista de quem está na sala (com indicador de quem está falando)
export function LiveVoiceMembers({ profiles }) {
  const parts = useParticipants()
  return parts.map((p) => (
    <div key={p.identity} className={'voice-member' + (p.isSpeaking ? ' speaking' : '')}>
      <span className="vm-av"><Avatar p={profiles[p.identity] || { username: p.name }} size={22} /></span>
      <span>{p.name}</span>
      {!p.isMicrophoneEnabled && <i title="Mudo">🔇</i>}
      {p.isScreenShareEnabled && <em className="live">AO VIVO</em>}
    </div>
  ))
}

// Versão de demonstração (capturas de tela sem servidor)
export function FakeStage({ people, title }) {
  const tiles = people.map((p, i) => (
    <div key={p.id} className="tile-wrap">
      <div className={'av-tile' + (i === 1 ? ' speaking' : '')}><div className="av-ring"><Avatar p={p} size={84} /></div><span className="av-name">{p.display_name}</span></div>
    </div>
  ))
  const share = !location.hash.includes('noscreen')
  return (
    <div className="stage">
      {share ? (
        <div className="stage-focus">
          <div className="stage-main fake-screen"><div><b>🎮 {people[0]?.display_name} está compartilhando a tela</b><span>1080p • 30 fps</span></div></div>
          <div className="stage-strip">{tiles}</div>
        </div>
      ) : <div className="stage-grid" style={{ '--cols': Math.ceil(Math.sqrt(people.length || 1)) }}>{tiles}</div>}
      <div className="stage-controls">
        <span className="stage-title">{title}</span>
        <button className="btn ghost">🎙️ Microfone</button><button className="btn ghost">📷 Câmera</button>
        <button className="btn ghost">🖥️ Compartilhar tela</button><button className="btn danger">{Icon.leave} Sair</button>
      </div>
    </div>
  )
}
