import { expect, test } from '@playwright/test';
import { enterGuestMode, openCreateModal, selectTime } from './helpers';

test('모바일에서 연속 등록, 날짜 이동 취소, 하루 완료를 확인한다', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await enterGuestMode(page);
	const quick = page.getByLabel('빠른 등록');
	await quick.fill('퇴근길 장보기');
	await quick.press('Enter');
	await expect(quick).toHaveValue('');
	await expect(quick).toBeFocused();
	await page.getByText('내일 하기').click();
	await page.getByText('실행 취소').click();
	await expect(page.getByText('퇴근길 장보기')).toBeVisible();
	await quick.fill('도서 반납');
	await page.getByRole('button', { name: '등록', exact: true }).click();
	const toggle = page.getByLabel('Toggle completion state');
	await expect(toggle).toHaveCount(2);
	await toggle.first().click();
	await expect(page.getByText('50%')).toBeVisible();
	await toggle.first().click();
	await expect(page.getByText(/오늘 계획을 모두 마쳤어요/)).toBeVisible();
	await expect(page.getByText(/계획된 할 일이 없습니다/)).toHaveCount(0);
	await page.getByRole('link', { name: '내일' }).click();
	await expect(page.getByRole('heading', { name: /내일 할 일/ })).toBeVisible();
	await quick.fill('세탁물 찾기');
	await quick.press('Enter');
	await page.getByText('오늘 하기').click();
	await page.getByText('실행 취소').click();
	await expect(page.getByText('세탁물 찾기')).toBeVisible();
});

test('체크리스트와 마감 임박순을 확인하고 상위 완료를 선택한다', async ({ page }) => {
	await enterGuestMode(page);
	await page.getByLabel('빠른 등록').fill('나중에');
	await page.getByRole('button', { name: '등록', exact: true }).click();
	await openCreateModal(page);
	await page.locator('#title').fill('장보기');
	await page.locator('#content').fill('- [x] 우유\n- [ ] 달걀');
	await selectTime(page, '18', '30');
	await page.getByText('저장하기').click();
	await page.getByLabel('정렬').selectOption('deadline');
	await expect(page.getByRole('heading', { level: 3 }).first()).toHaveText('장보기');
	await expect(page.getByTestId('due-time-badge')).toContainText(/남음|마감/);
	await expect(page.getByText('체크리스트 1/2')).toBeVisible();
	await page.getByLabel('할 일 미리보기: 장보기').click();
	await page.getByRole('checkbox').last().check();
	await page.getByText('할 일도 완료하기').click();
	await expect(page.getByText('50%')).toBeVisible();
	await page.reload();
	await expect(page.getByText('체크리스트 2/2')).toBeVisible();
	await expect(page.getByText('50%')).toBeVisible();
});

test('빠른 등록 저장 실패 시 작성 내용을 유지한다', async ({ page }) => {
	await enterGuestMode(page);
	await page.evaluate(() => {
		Storage.prototype.setItem = () => { throw new Error('저장 공간 부족'); };
	});
	const quick = page.getByLabel('빠른 등록');
	await quick.fill('도서 반납');
	await quick.press('Enter');
	await expect(page.getByRole('alert')).toContainText('저장하지 못했어요');
	await expect(quick).toHaveValue('도서 반납');
});

test('상세 미리보기에서 체크와 해제를 원문에 반영하고 카드에서 바로 저장한다', async ({ page }) => {
	await enterGuestMode(page);
	await openCreateModal(page);
	await page.locator('#title').fill('준비물');
	await page.locator('#content').fill('- [ ] 물\n- [x] 가방');
	await page.getByRole('button', { name: '미리보기', exact: true }).click();
	const tasks = page.getByTestId('markdown-preview').getByRole('checkbox');
	await expect(tasks.first()).toBeEnabled();
	await tasks.first().check();
	await tasks.last().uncheck();
	await expect(page.getByTestId('markdown-preview').locator('s')).toHaveText(['물']);
	await page.getByRole('button', { name: '작성', exact: true }).click();
	await expect(page.locator('#content')).toHaveValue('- [x] 물\n- [ ] 가방');
	await page.getByText('저장하기').click();
	await page.getByLabel('할 일 미리보기: 준비물').click();
	await page.getByRole('checkbox').last().check();
	await expect(page.getByText('할 일도 완료하기')).toBeVisible();
	await expect(page.getByRole('dialog').locator('s')).toHaveText(['물', '가방']);
	await page.reload();
	await expect(page.getByText('체크리스트 2/2')).toBeVisible();
});

test('간단 등록 제목을 상세 폼으로 넘기고 저장 후 비운다', async ({ page }) => {
	await enterGuestMode(page);
	const quick = page.getByLabel('빠른 등록');
	await quick.fill('도서관 가기');
	await openCreateModal(page);
	await expect(page.locator('#title')).toHaveValue('도서관 가기');
	await page.getByText('저장하기').click();
	await expect(quick).toHaveValue('');
	await expect(page.getByRole('heading', { name: '도서관 가기' })).toHaveCount(1);
});

for (const [width, height] of [[390, 844], [820, 1180], [1440, 900]]) {
	test(`${width}px에서 마지막 완료 직후만 축하 효과를 재생한다`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await enterGuestMode(page);
		const quick = page.getByLabel('빠른 등록');
		for (const title of ['우유 사기', '도서 반납']) {
			await quick.fill(title);
			await quick.press('Enter');
			await expect(quick).toHaveValue('');
		}
		const effect = page.getByTestId('celebration');
		const toggle = page.getByLabel('Toggle completion state');
		await expect(toggle).toHaveCount(2);
		await toggle.first().click();
		await expect(page.getByText('50%')).toBeVisible();
		await expect(effect).toHaveCount(0);
		await toggle.first().click();
		await expect(effect).toBeVisible();
		await expect(effect).toHaveCount(0);
		await page.reload();
		await expect(page.getByText('100%')).toBeVisible();
		await expect(effect).toHaveCount(0);
	});
}

test('완료 저장이 실패하면 축하 효과 없이 원래 상태를 유지한다', async ({ page }) => {
	await enterGuestMode(page);
	const quick = page.getByLabel('빠른 등록');
	await quick.fill('마지막 할 일');
	await quick.press('Enter');
	await expect(quick).toHaveValue('');
	await page.evaluate(() => {
		Storage.prototype.setItem = () => { throw new Error('저장 공간 부족'); };
	});
	await page.getByLabel('Toggle completion state').click();
	await expect(page.getByText('완료 상태를 저장하지 못했어요.')).toBeVisible();
	await expect(page.getByText('0%', { exact: true })).toBeVisible();
	await expect(page.getByTestId('celebration')).toHaveCount(0);
});
