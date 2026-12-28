import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import TodoFormModal from './TodoFormModal.svelte';
import type { Todo } from '$lib/types/todo';

// ─────────────────────────────────────────────
// Mock: TanStack Query hooks
// Supabase 연결 및 QueryClient 의존성을 제거한다.
// ─────────────────────────────────────────────
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();

vi.mock('$lib/features/todo/todoQueries', () => ({
	useCreateTodo: () => ({ mutate: mockCreateMutate, isPending: false }),
	useUpdateTodo: () => ({ mutate: mockUpdateMutate, isPending: false }),
	useDeleteTodo: () => ({ mutate: vi.fn(), isPending: false })
}));

// ─────────────────────────────────────────────
// Mock: 프리셋 쿼리 훅
// Supabase env 및 QueryClient 의존성을 제거한다.
// ─────────────────────────────────────────────
const mockCreatePresetMutate = vi.fn();
const mockDeletePresetMutate = vi.fn();
let mockPresets: unknown[] = [];

vi.mock('$lib/features/todo/presetQueries', () => ({
	usePresets: () => ({
		get data() {
			return mockPresets;
		},
		isLoading: false
	}),
	useCreatePreset: () => ({ mutate: mockCreatePresetMutate, isPending: false }),
	useDeletePreset: () => ({ mutate: mockDeletePresetMutate, isPending: false })
}));

// ─────────────────────────────────────────────
// 공통 테스트 픽스처
// ─────────────────────────────────────────────
const editingTodo: Todo = {
	id: 'todo-1',
	user_id: 'user-1',
	title: '기존 할 일 제목',
	content: '기존 내용',
	priority: 'medium',
	is_completed: false,
	due_date: '2026-04-14',
	due_time: null,
	created_at: '2026-04-14T09:00:00.000Z'
};

describe('TodoFormModal', () => {
	beforeEach(() => {
		mockCreateMutate.mockClear();
		mockUpdateMutate.mockClear();
		mockCreatePresetMutate.mockClear();
		mockDeletePresetMutate.mockClear();
		mockPresets = [];
	});

	// ──────────────────────────────────────────
	// Render
	// ──────────────────────────────────────────
	describe('Render', () => {
		it('isOpen=true이면 모달 헤더가 DOM에 나타난다', () => {
			render(TodoFormModal, { props: { isOpen: true } });
			expect(screen.getByRole('heading', { name: '새 할 일 추가' })).toBeInTheDocument();
		});

		it('isOpen=false이면 모달이 DOM에 존재하지 않는다', () => {
			render(TodoFormModal, { props: { isOpen: false } });
			expect(screen.queryByRole('heading', { name: '새 할 일 추가' })).not.toBeInTheDocument();
		});

		it('editingTodo 미전달 시 "새 할 일 추가" 헤더가 표시된다', () => {
			render(TodoFormModal, { props: { isOpen: true } });
			expect(screen.getByRole('heading', { name: '새 할 일 추가' })).toBeInTheDocument();
		});

		it('editingTodo 전달 시 "할 일 수정" 헤더가 표시된다', () => {
			render(TodoFormModal, { props: { isOpen: true, editingTodo } });
			expect(screen.getByRole('heading', { name: '할 일 수정' })).toBeInTheDocument();
		});

		it('수정 모드에서 editingTodo.title이 입력창에 채워진다', async () => {
			render(TodoFormModal, { props: { isOpen: true, editingTodo } });
			await tick(); // $effect 실행 대기
			const input = screen.getByLabelText('* 제목') as HTMLInputElement;
			expect(input.value).toBe('기존 할 일 제목');
		});
	});

	// ──────────────────────────────────────────
	// Interaction
	// ──────────────────────────────────────────
	describe('Interaction', () => {
		it('유효한 제목 입력 후 제출 시 createTodo.mutate가 호출된다', async () => {
			render(TodoFormModal, { props: { isOpen: true, defaultDate: '2026-04-14T00:00:00.000Z' } });
			const input = screen.getByLabelText('* 제목');
			await fireEvent.input(input, { target: { value: '새로운 할 일' } });
			const form = document.querySelector('form')!;
			await fireEvent.submit(form);
			expect(mockCreateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ title: '새로운 할 일', is_completed: false }),
				expect.any(Object)
			);
		});

		it('수정 모드에서 제출 시 updateTodo.mutate가 editingTodo.id와 함께 호출된다', async () => {
			render(TodoFormModal, { props: { isOpen: true, editingTodo } });
			await tick();
			const form = document.querySelector('form')!;
			await fireEvent.submit(form);
			expect(mockUpdateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'todo-1' }),
				expect.any(Object)
			);
		});

		it('X 버튼 클릭 시 모달이 DOM에서 사라진다', async () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			// 헤더의 닫기 버튼: rounded-full 클래스로 식별
			const closeBtn = container.querySelector('button.rounded-full') as HTMLButtonElement;
			expect(closeBtn).not.toBeNull();
			await fireEvent.click(closeBtn);
			await tick();
			expect(screen.queryByRole('heading', { name: '새 할 일 추가' })).not.toBeInTheDocument();
		});

		it('오버레이(배경) 클릭 시 모달이 DOM에서 사라진다', async () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			// 최상위 고정 div가 오버레이
			const overlay = container.querySelector('div.fixed') as HTMLDivElement;
			expect(overlay).not.toBeNull();
			await fireEvent.click(overlay);
			await tick();
			expect(screen.queryByRole('heading', { name: '새 할 일 추가' })).not.toBeInTheDocument();
		});
	});

	// ──────────────────────────────────────────
	// 프리셋
	// ──────────────────────────────────────────
	describe('프리셋', () => {
		const weeklyReport = {
			id: 'preset-1',
			user_id: 'guest',
			name: '주간 보고',
			title: '주간 업무 보고 작성',
			content: '지난주 성과 / 이번주 계획',
			priority: 'high' as const,
			created_at: '2026-09-06T00:00:00.000Z'
		};

		it('생성 모드에서는 프리셋 영역이 표시된다', () => {
			const { getByTestId } = render(TodoFormModal, { props: { isOpen: true } });
			expect(getByTestId('preset-selector')).toBeInTheDocument();
		});

		it('수정 모드에서는 프리셋 영역이 표시되지 않는다', () => {
			const { queryByTestId } = render(TodoFormModal, { props: { isOpen: true, editingTodo } });
			expect(queryByTestId('preset-selector')).toBeNull();
		});

		it('프리셋을 선택하면 제목·내용이 채워진다', async () => {
			mockPresets = [weeklyReport];
			const { getByTestId, container } = render(TodoFormModal, { props: { isOpen: true } });

			await fireEvent.click(getByTestId('preset-chip'));
			await tick();

			expect((screen.getByLabelText('* 제목') as HTMLInputElement).value).toBe(
				'주간 업무 보고 작성'
			);
			expect((container.querySelector('#content') as HTMLTextAreaElement).value).toBe(
				'지난주 성과 / 이번주 계획'
			);
		});

		it('프리셋으로 채운 뒤 세부 내용을 수정해 제출할 수 있다', async () => {
			mockPresets = [weeklyReport];
			const { getByTestId } = render(TodoFormModal, {
				props: { isOpen: true, defaultDate: '2026-09-06T00:00:00.000Z' }
			});

			await fireEvent.click(getByTestId('preset-chip'));
			await tick();
			await fireEvent.input(screen.getByLabelText('* 제목'), {
				target: { value: '주간 업무 보고 작성 (9월 1주차)' }
			});
			await fireEvent.submit(document.querySelector('form')!);

			expect(mockCreateMutate).toHaveBeenCalledWith(
				expect.objectContaining({
					title: '주간 업무 보고 작성 (9월 1주차)',
					content: '지난주 성과 / 이번주 계획',
					priority: 'high'
				}),
				expect.any(Object)
			);
		});
	});

	// ──────────────────────────────────────────
	// 마감 시각
	// ──────────────────────────────────────────
	describe('마감 시각', () => {
		it('마감 시각 입력 필드가 렌더링된다', () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			expect(container.querySelector('#due-time')).not.toBeNull();
		});

		it('마감 시각을 입력하고 제출하면 due_time이 함께 전달된다', async () => {
			const { container } = render(TodoFormModal, {
				props: { isOpen: true, defaultDate: '2026-04-14T00:00:00.000Z' }
			});
			await fireEvent.input(screen.getByLabelText('* 제목'), {
				target: { value: '마감 있는 할 일' }
			});
			await fireEvent.click(container.querySelector('#due-time')!);
			await fireEvent.change(await screen.findByLabelText('시'), { target: { value: '18' } });
			await fireEvent.change(screen.getByLabelText('분'), { target: { value: '30' } });
			await fireEvent.click(screen.getByRole('button', { name: '적용' }));
			await fireEvent.submit(document.querySelector('form')!);

			expect(mockCreateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ due_time: '18:30' }),
				expect.any(Object)
			);
		});

		it('마감 시각을 비우고 제출하면 due_time은 null로 전달된다', async () => {
			render(TodoFormModal, { props: { isOpen: true, defaultDate: '2026-04-14T00:00:00.000Z' } });
			await fireEvent.input(screen.getByLabelText('* 제목'), {
				target: { value: '마감 없는 할 일' }
			});
			await fireEvent.submit(document.querySelector('form')!);

			expect(mockCreateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ due_time: null }),
				expect.any(Object)
			);
		});

		it('수정 모드에서 기존 마감 시각이 입력창에 채워진다', async () => {
			const { container } = render(TodoFormModal, {
				props: { isOpen: true, editingTodo: { ...editingTodo, due_time: '18:30:00' } }
			});
			await tick();
			expect(container.querySelector('#due-time')).toHaveTextContent('18:30');
		});

		it('수정 모드에서 제출하면 due_time이 updates에 포함된다', async () => {
			render(TodoFormModal, {
				props: { isOpen: true, editingTodo: { ...editingTodo, due_time: '18:30:00' } }
			});
			await tick();
			await fireEvent.submit(document.querySelector('form')!);

			expect(mockUpdateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ updates: expect.objectContaining({ due_time: '18:30' }) }),
				expect.any(Object)
			);
		});
	});

	// ──────────────────────────────────────────
	// Layout
	// ──────────────────────────────────────────
	describe('레이아웃', () => {
		it('상세 내용 입력창은 기본 160px 이상이며 세로 크기를 조절할 수 있다', () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			const textarea = container.querySelector('#content') as HTMLTextAreaElement;
			expect(textarea.style.minHeight).toBe('160px');
			expect(textarea.className).toContain('resize-y');
		});

		it('Markdown 미리보기를 표시하고 원문을 유지한 채 다시 편집할 수 있다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			await fireEvent.input(screen.getByLabelText('상세 내용'), {
				target: { value: '## 제목\n\n- 항목\n\n**강조**' }
			});
			await fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
			const preview = screen.getByTestId('markdown-preview');
			expect(preview.querySelector('h2')?.textContent).toBe('제목');
			expect(preview.querySelector('li')?.textContent).toBe('항목');
			expect(preview.querySelector('strong')?.textContent).toBe('강조');
			await fireEvent.click(screen.getByRole('button', { name: '작성' }));
			expect((screen.getByLabelText('상세 내용') as HTMLTextAreaElement).value).toBe('## 제목\n\n- 항목\n\n**강조**');
		});

		it('미리보기 상태에서 저장해도 Markdown 원문을 전달한다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			await fireEvent.input(screen.getByLabelText('* 제목'), { target: { value: '마크다운 할 일' } });
			await fireEvent.input(screen.getByLabelText('상세 내용'), { target: { value: '**중요** 항목' } });
			await fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
			await fireEvent.submit(document.querySelector('form')!);
			expect(mockCreateMutate).toHaveBeenCalledWith(
				expect.objectContaining({ content: '**중요** 항목' }),
				expect.any(Object)
			);
		});

		it('미리보기에서 악성 HTML을 실행 가능한 요소로 렌더링하지 않는다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			await fireEvent.input(screen.getByLabelText('상세 내용'), {
				target: { value: '<img src=x onerror=alert(1)> [link](javascript:alert(1))' }
			});
			await fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
			const preview = screen.getByTestId('markdown-preview');
			expect(preview.querySelector('[onerror]')).toBeNull();
			expect(preview.querySelector('a[href^="javascript:"]')).toBeNull();
		});
		it('모달 패널에 기본 최소 높이(467px)가 지정되어 있다', () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			const panel = container.querySelector('div.fixed > div') as HTMLDivElement;
			expect(panel).not.toBeNull();
			// 기존 실측 기본 높이 427px + 40px
			expect(panel.className).toContain('min-h-[467px]');
		});

		it('상세 내용 textarea는 드래그한 높이를 flex 배치에 덮어쓰이지 않는다', () => {
			const { container } = render(TodoFormModal, { props: { isOpen: true } });
			const textarea = container.querySelector('#content') as HTMLTextAreaElement;
			expect(textarea.className).not.toContain('flex-1');
		});
	});

	// ──────────────────────────────────────────
	// Edge Case (Validation)
	// ──────────────────────────────────────────
	describe('유효성 검사', () => {
		it('제목 미입력 제출 → "제목을 입력해주세요." 에러가 표시된다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			const form = document.querySelector('form')!;
			await fireEvent.submit(form);
			expect(screen.getByText('제목을 입력해주세요.')).toBeInTheDocument();
		});

		it('71자 입력 시 oninput 핸들러가 70자로 잘라낸다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			const input = screen.getByLabelText('* 제목') as HTMLInputElement;
			await fireEvent.input(input, { target: { value: 'a'.repeat(71) } });
			expect(input.value).toHaveLength(70);
		});

		it('제목 미입력 제출 시 createTodo.mutate가 호출되지 않는다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			const form = document.querySelector('form')!;
			await fireEvent.submit(form);
			expect(mockCreateMutate).not.toHaveBeenCalled();
		});

		it('정확히 50자 제목은 에러 없이 createTodo.mutate를 호출한다', async () => {
			render(TodoFormModal, { props: { isOpen: true } });
			const input = screen.getByLabelText('* 제목');
			await fireEvent.input(input, { target: { value: 'a'.repeat(50) } });
			const form = document.querySelector('form')!;
			await fireEvent.submit(form);
			expect(screen.queryByText('제목은 70자를 넘을 수 없습니다.')).not.toBeInTheDocument();
			expect(mockCreateMutate).toHaveBeenCalled();
		});
	});
});
