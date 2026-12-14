import { useGLTF } from '@react-three/drei'
import BoyCharacter from './BoyCharacter'
import { AVATAR_URL } from './avatarConfig'

// Loads a Ready Player Me (or any) rigged GLB. Kept in its own component so the
// useGLTF hook is only ever called when a URL exists.
function AvatarModel({ url, ...props }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} {...props} />
}

// With a glTF avatar URL (prop or avatarConfig.AVATAR_URL) we load that;
// otherwise the hand-built vinyl-toy "me" (long hair, round glasses), with no
// external assets. Takes the same props as BoyCharacter (poseRef, ...).
export default function Character({ url = AVATAR_URL, ...props }) {
  if (url) return <AvatarModel url={url} {...props} />
  return <BoyCharacter {...props} />
}
