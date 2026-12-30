<script>
  // A player as a game character: their own avatar, no background, any face.
  import { parseAvatar, renderer, loadRenderer } from '../engine/avatar.js';
  import { poseFor } from '../engine/avatarParts.js';
  loadRenderer();
  export let avatar = null;
  export let id = '';
  export let face = 'smile';
  export let bounce = 0; // bump to make them hop in place
  let img;
  $: a = parseAvatar(avatar, id);
  $: src = $renderer ? $renderer.renderPose(a, poseFor(face, a)) : null;
  $: if (bounce && img?.animate) img.parentElement.animate([{ scale: 1 }, { scale: '1.12 .9' }, { scale: '.95 1.08' }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
</script>

<!-- hold the space until the art arrives so nothing jumps -->
<img bind:this={img} {src} alt="" draggable="false" style:visibility={src ? 'visible' : 'hidden'} />
