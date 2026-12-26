<script lang="ts">
	import { onDestroy } from 'svelte';
	import { moveNotice, UNDO_DURATION_MS, type MoveNotice } from '$lib/features/todo/daily';
	import { useUpdateTodo } from '$lib/features/todo/todoQueries';

	const update = useUpdateTodo();
	onDestroy(() => moveNotice.set(null));
	$effect(() => {
		if (!$moveNotice) return;
		const timer = setTimeout(() => moveNotice.set(null), UNDO_DURATION_MS);
		return () => clearTimeout(timer);
	});

	/** @returns 이동 전 날짜만 복구해 다른 편집을 보존한다. */
	const handleUndo = async (notice: MoveNotice) => {
		moveNotice.set(null);
		try {
			await update.mutateAsync({ id: notice.id, updates: { due_date: notice.original } });
		} catch {
			moveNotice.set('이동을 취소하지 못했어요.');
		}
	};
</script>

{#if $moveNotice}
	{@const notice = $moveNotice}
	<div role="status" class="fixed bottom-40 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-xl bg-foreground px-4 py-2 text-sm text-background shadow-lg">
		{#if typeof notice === 'string'}
			<span class="py-2">{notice}</span>
		{:else}
			<div class="min-w-0">
				<p class="text-sm">{notice.destination === 'today' ? '오늘' : '내일'}로 옮겼어요.</p>
			</div>
			<button class="shrink-0 py-3 font-semibold underline underline-offset-4" onclick={() => handleUndo(notice)}>실행 취소</button>
		{/if}
	</div>
{/if}
