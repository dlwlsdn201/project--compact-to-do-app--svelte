<script lang="ts">
	import { onMount } from 'svelte';
	import confetti from 'canvas-confetti';

	// https://www.kirilv.com/canvas-confetti/#realistic
	const ORIGIN = { y: 0.7 };
	const REALISTIC_BURSTS = [
		{ particleCount: 50, spread: 26, startVelocity: 55 },
		{ particleCount: 40, spread: 60 },
		{ particleCount: 70, spread: 100, decay: 0.91, scalar: 0.8 },
		{ particleCount: 20, spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 },
		{ particleCount: 20, spread: 120, startVelocity: 45 }
	] satisfies confetti.Options[];

	let canvas = $state<HTMLCanvasElement>();
	let visible = $state(true);

	onMount(() => {
		if (!canvas) return;
		const fire = confetti.create(canvas, {
			resize: true,
			useWorker: true,
			disableForReducedMotion: true
		});
		const bursts = REALISTIC_BURSTS.map((burst) => fire({ ...burst, origin: ORIGIN }));
		void Promise.all(bursts).finally(() => (visible = false));
		return () => fire.reset();
	});
</script>

{#if visible}
	<canvas bind:this={canvas} aria-hidden="true" data-testid="celebration"
		class="pointer-events-none fixed inset-0 z-[110] h-full w-full"></canvas>
{/if}
