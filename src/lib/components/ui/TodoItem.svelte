<script lang="ts">
	import type { Todo } from '$lib/types/todo';
	import { useUpdateTodo, useDeleteTodo } from '$lib/features/todo/todoQueries';
	import { getTodoPriorityStyle } from '$lib/features/todo/todoPriority';
	import { Dialog } from 'bits-ui';
	import { Trash2, Pencil, Clock } from 'lucide-svelte';
	import TodoPreviewModal from '$lib/components/ui/TodoPreviewModal.svelte';
	import { deadline, minuteClock, moveNotice } from '$lib/features/todo/daily';
	import { getTaskProgress } from '$lib/features/todo/markdownTaskList';
	import { formatDueTime, getTomorrowDateString } from '$lib/utils/date';

	let { todo, showDate = false, isHistoryArea = false, moveTo, onCompleted, onEdit }: {
		todo: Todo;
		showDate?: boolean;
		isHistoryArea?: boolean;
		moveTo?: 'today' | 'tomorrow';
		onCompleted?: () => void;
		onEdit?: (todo: Todo) => void;
	} = $props();

	const updateTodo = useUpdateTodo();
	const deleteTodo = useDeleteTodo();
	let isDeleteConfirmOpen = $state(false);
	let isDeleting = $state(false);
	let hasDeleteError = $state(false);

	/** @returns 낙관적 갱신이 아닌 저장 성공 시점에만 축하 효과를 요청한다. */
	const toggleCompletion = async () => {
		const isCompleted = !todo.is_completed;
		const notify = onCompleted;
		try {
			const saved = await updateTodo.mutateAsync({
				id: todo.id, updates: { is_completed: isCompleted }
			});
			if (isCompleted && saved?.is_completed) notify?.();
		} catch {
			moveNotice.set('완료 상태를 저장하지 못했어요.');
		}
	};

	/** @returns 삭제 확인을 표시한다. */
	const handleDelete = (): void => {
		hasDeleteError = false;
		isDeleteConfirmOpen = true;
	};

	/** @returns 삭제 요청이 성공할 때만 확인을 닫는다. */
	const handleConfirmDelete = async (): Promise<void> => {
		isDeleting = true;
		hasDeleteError = false;
		try {
			await deleteTodo.mutateAsync(todo.id);
			isDeleteConfirmOpen = false;
		} catch {
			hasDeleteError = true;
		} finally {
			isDeleting = false;
		}
	};

	const handleMove = async (destination: 'today' | 'tomorrow') => {
		const notice = { id: todo.id, original: todo.due_date, destination };
		const due_date = destination === 'today' ? new Date().toISOString() : getTomorrowDateString();
		moveNotice.set(null);
		try {
			await updateTodo.mutateAsync({ id: notice.id, updates: { due_date } });
			moveNotice.set(notice);
		} catch {
			moveNotice.set('할 일을 옮기지 못했어요.');
		}
	};

	const dueTimeLabel = $derived(formatDueTime(todo.due_time));
	const timing = $derived(dueTimeLabel && !isHistoryArea ? deadline(todo, $minuteClock) : null);
	const tasks = $derived(getTaskProgress(todo.content));
	const priority = $derived(getTodoPriorityStyle(todo.priority));
</script>

<div
	class="group relative isolate flex flex-wrap items-start gap-3 p-4 mb-3 rounded-xl border bg-card transition-all hover:shadow-md
	{todo.is_completed ? 'bg-muted/50 border-transparent shadow-none' : 'border-border shadow-sm'}"
>
	<div class="mt-0.5">
		<button
			class="relative z-10 flex h-5 w-5 items-center justify-center rounded border-2 transition-colors
			{todo.is_completed ? 'bg-yellow-500 border-yellow-500 text-black' : 'border-muted-foreground'}"
			onclick={toggleCompletion}
			aria-label="Toggle completion state"
		>
			{#if todo.is_completed}
				<svg
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="lucide lucide-check w-3.5 h-3.5"
				>
					<path d="M20 6 9 17l-5-5" />
				</svg>
			{/if}
		</button>
	</div>

	<Dialog.Root>
		<!-- 기존 작업 버튼은 이 클릭 영역 위에 배치한다. -->
		<Dialog.Trigger
			type="button"
			class="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
			disabled={isDeleteConfirmOpen}
			aria-label={`할 일 미리보기: ${todo.title}`}
		/>
		<TodoPreviewModal {todo} onComplete={toggleCompletion} />
	</Dialog.Root>

	<div class="flex-1 min-w-0 flex flex-col gap-1">
		<div class="flex flex-col w-full">
			<h3
				class="text-base font-semibold leading-snug tracking-tight transition-all break-words
				{todo.is_completed ? 'line-through text-muted-foreground' : 'text-foreground'}"
			>
				{todo.title}
			</h3>
		</div>
		
		{#if tasks}
			<div class="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
				<span class="shrink-0 tabular-nums">체크리스트 {tasks.done}/{tasks.total}</span>
				<progress class="h-1.5 min-w-0 max-w-24 flex-1 overflow-hidden rounded-full accent-foreground" aria-label="체크리스트 진행률" value={tasks.done} max={tasks.total}></progress>
			</div>
		{:else if todo.content}
			<p class="text-xs text-muted-foreground line-clamp-2 break-words mt-0.5 {todo.is_completed ? 'opacity-60' : ''}">
				{todo.content}
			</p>
		{/if}
		
		<div class="flex flex-wrap items-center gap-2 mt-1.5">
			{#if showDate}
				<div class="text-[10px] text-muted-foreground font-medium">
					{new Date(todo.created_at).toLocaleDateString('ko-KR')}
				</div>
			{/if}
			{#if dueTimeLabel}
				<span
					data-testid="due-time-badge"
					class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-[4px]
					{timing?.state === 'late' || (isHistoryArea && !todo.is_completed)
						? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
						: timing?.state === 'soon'
							? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400'
							: 'bg-muted text-muted-foreground'}
					{todo.is_completed ? 'opacity-60' : ''}"
				>
					<Clock class="w-3 h-3" />
					{dueTimeLabel}{timing ? ` · ${timing.label}` : isHistoryArea && !todo.is_completed ? ' 마감' : ''}
				</span>
			{/if}
			<span class="text-[10px] font-bold px-2 py-0.5 rounded-[4px] {priority.badgeClass} {priority.textClass}">
				우선순위 {priority.label}
			</span>
		</div>
	</div>

	<div class="flex flex-col items-end sm:items-center gap-2 flex-shrink-0 ml-1">
		{#if (isHistoryArea || moveTo) && !todo.is_completed}
			<div class="flex flex-col sm:flex-row gap-1">
				{#if isHistoryArea || moveTo === 'today'}
				<button
					class="relative z-10 px-2 py-1 bg-yellow-100 text-yellow-800 text-[10px] rounded hover:bg-yellow-200 transition-colors dark:bg-yellow-900/40 dark:text-yellow-400 font-medium border border-yellow-200 dark:border-yellow-800 whitespace-nowrap"
					onclick={() => handleMove('today')}
				>
					오늘 하기
				</button>
				{/if}
				{#if isHistoryArea || moveTo === 'tomorrow'}
				<button
					class="relative z-10 px-2 py-1 bg-blue-100 text-blue-800 text-[10px] rounded hover:bg-blue-200 transition-colors dark:bg-blue-900/40 dark:text-blue-400 font-medium border border-blue-200 dark:border-blue-800 whitespace-nowrap"
					onclick={() => handleMove('tomorrow')}
				>
					내일 하기
				</button>
				{/if}
			</div>
		{/if}

		<div class="flex flex-row w-full justify-end gap-x-1">
		{#if onEdit}
			<button
				class="relative z-10 p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring shrink-0"
				onclick={() => onEdit(todo)}
				aria-label="Edit todo"
			>
				<Pencil class="w-4 h-4" />
			</button>
		{/if}

		<button
			type="button"
			class="relative z-10 p-1.5 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors focus:outline-none focus:ring-2 focus:ring-ring shrink-0"
			onclick={handleDelete}
			aria-label="Delete todo"
		>
			<Trash2 class="w-4 h-4" />
		</button>
		</div>
	</div>
	{#if isDeleteConfirmOpen}
		<div role="alertdialog" aria-label="할 일 삭제 확인" class="relative z-10 basis-full w-full rounded-md border border-destructive/40 bg-card p-3 text-sm">
			<p>정말로 이 할 일을 삭제하시겠습니까?</p>
			{#if hasDeleteError}<p role="alert" class="mt-2 text-destructive">삭제하지 못했습니다. 다시 시도해 주세요.</p>{/if}
			<div class="mt-3 flex justify-end gap-2">
				<button type="button" disabled={isDeleting} class="rounded-md border border-input px-3 py-1.5 hover:bg-muted disabled:opacity-50" onclick={() => (isDeleteConfirmOpen = false)}>취소</button>
				<button type="button" disabled={isDeleting} class="rounded-md bg-destructive px-3 py-1.5 text-destructive-foreground disabled:opacity-50" onclick={handleConfirmDelete}>{isDeleting ? '삭제 중...' : '삭제 확정'}</button>
			</div>
		</div>
	{/if}
</div>
