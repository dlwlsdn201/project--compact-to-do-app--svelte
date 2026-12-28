<script lang="ts">
	import { DEFAULT_PRIORITY, TITLE_LIMIT } from '$lib/features/todo/daily';
	import { slide } from 'svelte/transition';
	import type { Priority, Todo } from '$lib/types/todo';
	import { useCreateTodo, useUpdateTodo } from '$lib/features/todo/todoQueries';
	import { normalizeDueTime } from '$lib/utils/date';
	import TodoPresetSelector from './TodoPresetSelector.svelte';
	import type { TodoPreset } from '$lib/types/preset';
	import { Popover } from 'bits-ui';
	import { Clock, X } from 'lucide-svelte';
	// Simple Zod integration
	import { z } from 'zod';
	import { getTaskProgress, renderMarkdownTaskList, updateMarkdownTaskItem } from '$lib/features/todo/markdownTaskList';
	import { marked } from 'marked';
	import DOMPurify from 'dompurify';

	const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
	const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));
	const CONTENT_MIN_HEIGHT_PX = 160;
	const previewMarkdown = (source: string): string => getTaskProgress(source)
		? renderMarkdownTaskList(source, false)
		: DOMPurify.sanitize(marked.parse(source, { async: false, breaks: true }) as string);

	let { isOpen = $bindable(false), editingTodo = null, initialTitle = '', onCreated, defaultDate = new Date().toISOString() } = $props<{
		isOpen: boolean;
		editingTodo?: Todo | null;
		defaultDate?: string;
		initialTitle?: string;
		onCreated?: () => void;
	}>();

	const createTodo = useCreateTodo();
	const updateTodo = useUpdateTodo();

	let title = $state('');
	let content = $state('');
	let priority = $state<Priority>(DEFAULT_PRIORITY);
	let dueTime = $state('');
	let pickerOpen = $state(false);
	let hour = $state('');
	let minute = $state('');

	/** @returns 적용하기 전까지 기존 마감 시각을 유지한다. */
	const handlePickerChange = (open: boolean) => {
		if (open) {
			const now = new Date();
			[hour, minute] = dueTime ? dueTime.split(':') : [HOURS[now.getHours()], MINUTES[now.getMinutes()]];
		}
	};

	const handleApplyTime = () => {
		dueTime = `${hour}:${minute}`;
		pickerOpen = false;
	};
	let error = $state<string | null>(null);
	let isPreview = $state(false);

	$effect(() => {
		if (isOpen) {
			pickerOpen = false;
			if (editingTodo) {
				title = editingTodo.title;
				content = editingTodo.content || '';
				priority = editingTodo.priority as Priority;
				dueTime = normalizeDueTime(editingTodo.due_time) ?? '';
			} else {
				title = initialTitle;
				content = '';
				priority = DEFAULT_PRIORITY;
				dueTime = '';
			}
			error = null;
			isPreview = false;
		}
	});

	/** @returns 저장 전 초안만 변경해 닫기 동작으로 취소할 수 있게 한다. */
	const handleTaskChange = ({ target }: Event) => {
		if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox') return;
		const next = updateMarkdownTaskItem(content, Number(target.dataset.taskIndex), target.checked);
		if (next !== null) content = next;
		else target.checked = !target.checked;
	};

	const schema = z.object({
		title: z.string().min(1, '제목을 입력해주세요.').max(TITLE_LIMIT, `제목은 ${TITLE_LIMIT}자를 넘을 수 없습니다.`),
		content: z.string().optional(),
		priority: z.enum(['low', 'medium', 'high'])
	});

	/** 프리셋 선택 시 폼을 템플릿 값으로 채운다. 이후 세부 내용은 사용자가 수정한다. */
	function applyPreset(preset: TodoPreset) {
		title = preset.title;
		content = preset.content ?? '';
		priority = preset.priority;
		error = null;
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const result = schema.safeParse({ title, content, priority });
		if (!result.success) {
			error = result.error.issues?.[0]?.message || '오류가 발생했습니다.';
			return;
		}

		// Success
		error = null;
		
		if (editingTodo) {
			updateTodo.mutate(
				{
					id: editingTodo.id,
					updates: {
						title: result.data.title,
						content: result.data.content || null,
						priority: result.data.priority,
						due_time: normalizeDueTime(dueTime)
					}
				},
				{
					onSuccess: () => {
						isOpen = false;
					}
				}
			);
		} else {
			createTodo.mutate(
				{
					title: result.data.title,
					content: result.data.content || null,
					priority: result.data.priority,
					is_completed: false,
					due_date: defaultDate,
					due_time: normalizeDueTime(dueTime)
				},
				{
					onSuccess: () => {
						isOpen = false;
						onCreated?.();
					}
				}
			);
		}
	}

	function close() {
		isOpen = false;
	}
</script>

{#if isOpen}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-start sm:items-center justify-center overflow-y-auto p-4 pt-16 sm:pt-4 transition-all"
		onclick={close}
	>
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div
			class="bg-card text-card-foreground border rounded-2xl w-full max-w-md shadow-lg flex flex-col pt-2 min-h-[467px] my-auto"
			onclick={(e) => e.stopPropagation()}
			in:slide={{ duration: 250, axis: 'y' }}
			out:slide={{ duration: 200, axis: 'y' }}
		>
			<div class="flex items-center justify-between px-4 pb-2 border-b">
				<h2 class="text-lg font-semibold tracking-tight">{editingTodo ? '할 일 수정' : '새 할 일 추가'}</h2>
				<button class="p-2 hover:bg-muted rounded-full" onclick={close}>
					<X class="w-5 h-5" />
				</button>
			</div>

			<form class="p-4 flex flex-1 flex-col gap-4" onsubmit={handleSubmit}>
				{#if !editingTodo}
					<TodoPresetSelector {title} {content} {priority} onApply={applyPreset} />
					<div class="border-t"></div>
				{/if}

				<div class="flex flex-col gap-1.5">
					<label for="title" class="text-sm font-medium">
						<span class="text-xs text-red-500">*</span>
						제목
					</label>

					<div class="relative">
						<input
							id="title"
							type="text"
							bind:value={title}
							class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-14 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
							placeholder="무엇을 해야 하나요?"
							maxlength={TITLE_LIMIT}
							oninput={(e) => {
								const el = e.currentTarget as HTMLInputElement;
								if (el.value.length > TITLE_LIMIT) {
									el.value = el.value.slice(0, TITLE_LIMIT);
									title = el.value;
								}
							}}
							required
							autofocus
						/>
						<span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none {title.length >= TITLE_LIMIT ? 'text-red-500' : 'text-muted-foreground'}">
							{title.length}/{TITLE_LIMIT}
						</span>
					</div>
				</div>

				<div class="flex flex-1 flex-col gap-1.5">
					<div class="flex items-center justify-between">
						<label for="content" class="text-sm font-medium">상세 내용</label>
						<div class="flex rounded-md border border-input p-0.5" aria-label="상세 내용 표시 방식">
							<button type="button" aria-pressed={!isPreview} class="rounded px-2 py-1 text-xs {isPreview ? 'text-muted-foreground' : 'bg-muted font-medium'}" onclick={() => (isPreview = false)}>작성</button>
							<button type="button" aria-pressed={isPreview} class="rounded px-2 py-1 text-xs {isPreview ? 'bg-muted font-medium' : 'text-muted-foreground'}" onclick={() => (isPreview = true)}>미리보기</button>
						</div>
					</div>
					{#if isPreview}
						<div onchange={handleTaskChange} data-testid="markdown-preview" aria-label="상세 내용 미리보기" style:height="{CONTENT_MIN_HEIGHT_PX}px" class="markdown-preview w-full overflow-y-auto rounded-md border border-input bg-background px-3 py-2 text-sm break-words">
							{#if content.trim()}{@html previewMarkdown(content)}{:else}<span class="text-muted-foreground">미리볼 내용이 없습니다.</span>{/if}
						</div>
					{:else}
						<textarea
							id="content"
							bind:value={content}
							style:min-height="{CONTENT_MIN_HEIGHT_PX}px"
							class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
							placeholder="Markdown으로 자세한 내용을 기록하세요"
						></textarea>
					{/if}
				</div>

				<div class="flex flex-col gap-1.5">
					<label for="due-time" class="text-sm font-medium">
						마감 시각 <span class="text-xs font-normal text-muted-foreground">(선택)</span>
					</label>
					<div class="flex items-center gap-2">
						<Popover.Root bind:open={pickerOpen} onOpenChange={handlePickerChange}>
							<Popover.Trigger id="due-time" type="button"
								class="flex h-10 flex-1 items-center justify-between rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">
								<span class:text-muted-foreground={!dueTime}>{dueTime || '시각 선택'}</span>
								<Clock class="size-4 text-muted-foreground" aria-hidden="true" />
							</Popover.Trigger>
							<Popover.Content aria-label="마감 시각 선택" sideOffset={6} collisionPadding={12}
								class="z-[101] w-60 rounded-xl border bg-card p-3 text-card-foreground shadow-lg">
								<div class="flex items-center gap-2">
									<label class="flex flex-1 items-center gap-1 text-sm">
										<select bind:value={hour} class="h-10 flex-1 rounded-md border border-input bg-background px-2">
											{#each HOURS as value}<option {value}>{value}</option>{/each}
										</select>시
									</label>
									<label class="flex flex-1 items-center gap-1 text-sm">
										<select bind:value={minute} class="h-10 flex-1 rounded-md border border-input bg-background px-2">
											{#each MINUTES as value}<option {value}>{value}</option>{/each}
										</select>분
									</label>
								</div>
								<div class="mt-3 flex justify-end gap-2 text-sm">
									<Popover.Close type="button" class="rounded-md px-3 py-2 hover:bg-muted">취소</Popover.Close>
									<button type="button" onclick={handleApplyTime} class="rounded-md bg-primary px-3 py-2 text-primary-foreground">적용</button>
								</div>
							</Popover.Content>
						</Popover.Root>
						{#if dueTime}
							<button
								type="button"
								class="h-10 shrink-0 rounded-md border border-input px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
								onclick={() => (dueTime = '')}
							>
								지우기
							</button>
						{/if}
					</div>
				</div>

				<div class="flex flex-col gap-1.5">
					<label for="priority" class="text-sm font-medium">우선순위</label>
					<div class="flex gap-2">
						<button
							type="button"
							class="flex-1 py-2 rounded-md border text-sm font-medium transition-colors
							{priority === 'low' ? 'bg-green-100 border-green-200 text-green-800 dark:bg-green-900/40 dark:border-green-800 dark:text-green-400' : 'bg-transparent border-input text-foreground hover:bg-muted'}"
							onclick={() => (priority = 'low')}
						>
							낮음
						</button>
						<button
							type="button"
							class="flex-1 py-2 rounded-md border text-sm font-medium transition-colors
							{priority === 'medium' ? 'bg-yellow-100 border-yellow-200 text-yellow-800 dark:bg-yellow-900/40 dark:border-yellow-800 dark:text-yellow-400' : 'bg-transparent border-input text-foreground hover:bg-muted'}"
							onclick={() => (priority = 'medium')}
						>
							중간
						</button>
						<button
							type="button"
							class="flex-1 py-2 rounded-md border text-sm font-medium transition-colors
							{priority === 'high' ? 'bg-red-100 border-red-200 text-red-800 dark:bg-red-900/40 dark:border-red-800 dark:text-red-400' : 'bg-transparent border-input text-foreground hover:bg-muted'}"
							onclick={() => (priority = 'high')}
						>
							높음
						</button>
					</div>
				</div>

				{#if error}
					<p class="text-sm text-destructive font-medium mt-1">{error}</p>
				{/if}

				<button
					type="submit"
					disabled={createTodo.isPending || updateTodo.isPending}
					class="mt-4 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 w-full"
				>
					{createTodo.isPending || updateTodo.isPending ? '저장 중...' : '저장하기'}
				</button>
			</form>
		</div>
	</div>
{/if}

<style>
	.markdown-preview :global(h1), .markdown-preview :global(h2), .markdown-preview :global(h3) { font-weight: 600; line-height: 1.4; margin: 0.75em 0 0.35em; }
	.markdown-preview :global(h1) { font-size: 1.5em; }
	.markdown-preview :global(h2) { font-size: 1.3em; }
	.markdown-preview :global(h3) { font-size: 1.15em; }
	.markdown-preview :global(p), .markdown-preview :global(ul), .markdown-preview :global(ol), .markdown-preview :global(pre), .markdown-preview :global(blockquote) { margin: 0.5em 0; }
	.markdown-preview :global(ul) { list-style: disc; padding-left: 1.5em; }
	.markdown-preview :global(ol) { list-style: decimal; padding-left: 1.5em; }
	.markdown-preview :global(a) { color: var(--primary); text-decoration: underline; }
	.markdown-preview :global(blockquote) { border-left: 3px solid var(--border); padding-left: 0.75em; color: var(--muted-foreground); }
	.markdown-preview :global(code) { background: var(--muted); border-radius: 0.25rem; padding: 0.1em 0.25em; }
	.markdown-preview :global(pre) { overflow-x: auto; background: var(--muted); border-radius: 0.375rem; padding: 0.75em; }
	.markdown-preview :global(pre code) { padding: 0; }
</style>
