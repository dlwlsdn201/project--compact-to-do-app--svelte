<script lang="ts">
	import { FilePenLine } from 'lucide-svelte';
	import DayCelebration from './DayCelebration.svelte';
	import { useCreateTodo } from '$lib/features/todo/todoQueries';
	import { DEFAULT_PRIORITY, TITLE_LIMIT } from '$lib/features/todo/daily';
	import { getTomorrowDateString } from '$lib/utils/date';

	let { total, done, isTomorrow = false, title = $bindable(''), onDetails, celebration }: {
		title: string;
		onDetails: () => void;
		celebration: number;
		total: number;
		done: number;
		isTomorrow?: boolean;
	} = $props();
	const create = useCreateTodo();
	const percent = $derived(total ? Math.round(done / total * 100) : 0);
	const accent = $derived(isTomorrow ? 'bg-blue-500 text-white' : 'bg-yellow-500 text-black');
	let input: HTMLInputElement;
	let hasError = $state(false);

	/** @returns 제목만 저장하고 실패하면 입력값을 유지한다. */
	const handleSubmit = async (event: SubmitEvent) => {
		event.preventDefault();
		if (!title.trim() || create.isPending) return;
		hasError = false;
		try {
			await create.mutateAsync({
				title: title.trim(), content: null, priority: DEFAULT_PRIORITY,
				due_date: isTomorrow ? getTomorrowDateString() : new Date().toISOString(),
				due_time: null, is_completed: false
			});
			title = '';
		} catch {
			hasError = true;
		} finally {
			input?.focus();
		}
	};
</script>

{#if total}
	<div class="space-y-2 text-sm">
		<div class="flex items-center justify-between gap-2" aria-live="polite">
			<span>{total}개 중 <strong>{done}개 완료</strong> · {total - done}개 남음</span>
			<strong class="tabular-nums">{percent}%</strong>
		</div>
		<div class="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="달성률" aria-valuenow={percent}>
			<div class="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 {accent}" style:width={percent + '%'}></div>
		</div>
	</div>
{/if}
{#if celebration}
	{#key celebration}<DayCelebration />{/key}
{/if}
<form class="flex items-center gap-1 rounded-xl border bg-card p-1.5 pl-3 focus-within:ring-2 focus-within:ring-ring" onsubmit={handleSubmit}>
	<input bind:this={input} bind:value={title} aria-label="빠른 등록" placeholder="할 일 제목" maxlength={TITLE_LIMIT} readonly={create.isPending} enterkeyhint="done" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
	<button type="submit" title="등록 (Enter)" disabled={!title.trim() || create.isPending}
		class="min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold disabled:bg-muted disabled:text-muted-foreground {accent}">
		등록
	</button>
	<button type="button" aria-label="자세히 등록" title="자세히 등록" disabled={create.isPending}
		class="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" onclick={onDetails}>
		<FilePenLine aria-hidden="true" class="size-5" />
	</button>
</form>
{#if hasError}<p role="alert" class="text-sm text-destructive">저장하지 못했어요. 다시 시도해 주세요.</p>{/if}
