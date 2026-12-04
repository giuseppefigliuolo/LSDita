import { useChosenVoice } from '../../hooks/useSpeech'
import { isBasicVoice } from '../../utils/voices'

/**
 * Which voice the coach speaks with (read-only: the best Italian one is
 * picked by itself), and where to get a better one when only a basic
 * voice is installed.
 */
export default function VoiceLine() {
  const voice = useChosenVoice()
  return (
    <>
      <p className="mt-1 text-xs text-plum" data-testid="voice-name">
        Voce: {voice ? voice.name : 'quella di sistema'}
      </p>
      {isBasicVoice(voice) && (
        <p className="mt-0.5 text-xs text-brown">
          Per una voce più naturale, su iPhone scaricala in Impostazioni › Accessibilità › Contenuto letto › Voci › Italiano.
        </p>
      )}
    </>
  )
}
