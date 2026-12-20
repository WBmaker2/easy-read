import { expect, test } from '@playwright/test';

test.describe('EasyRead E2E smoke suite', () => {
  test('loads input screen, opens demos, verifies anti-stigma parity, SVG flowcharts, rubric & export menu', async ({
    page,
  }) => {
    await page.goto('/');

    // Step 1 landing view
    await expect(page.getByText('하나의 교과서 지문으로, 모두에게 똑같이 존중받는 3종 활동지')).toBeVisible();
    await expect(page.getByText('시각 비계 SVG 순서도')).toBeVisible();
    await expect(page.getByText('다문화 한국어(KSL) 모국어 어휘 병기')).toBeVisible();

    // Open Social Studies demo (includes comparison table + rubric + SVG diagram)
    await page.getByRole('button', { name: /우리나라의 삼권분립과 민주 정치/ }).click();

    // Anti-stigma full-field badge & identical titles across L1/L2/L3
    await expect(page.getByText(/낙인 표현 0건 검증됨/)).toBeVisible();
    const previewSheet = page.locator('main article.a4-sheet');
    const titleL2 = await previewSheet.locator('h1').textContent();
    await expect(previewSheet).toContainText('국회·정부·법원 한눈에 보기');
    await expect(previewSheet.locator('svg[aria-label="핵심 개념 흐름"]')).toBeVisible();

    await page.getByRole('tab', { name: /Level 3/ }).click();
    const titleL3 = await previewSheet.locator('h1').textContent();
    await expect(previewSheet.locator('svg[aria-label="풀이 단계 순서도"]').first()).toBeVisible();

    await page.getByRole('tab', { name: /Level 1/ }).click();
    const titleL1 = await previewSheet.locator('h1').textContent();

    expect(titleL1?.trim()).toBe(titleL2?.trim());
    expect(titleL2?.trim()).toBe(titleL3?.trim());

    // Comparison chart & Rubric tab
    await page.getByRole('button', { name: '3단계 비교 그래프' }).click();
    await expect(page.getByText(/평균 문장 길이 비교/)).toBeVisible();

    await page.getByRole('button', { name: '정답 · 루브릭 · 세특' }).click();
    await expect(page.getByText('단계별 모범 답안')).toBeVisible();
    await expect(page.getByText('과정중심평가 루브릭')).toBeVisible();

    // Export menu includes school template patcher
    await page.getByRole('button', { name: '개별·인쇄' }).click();
    await expect(page.getByText(/학교 양식\(\.hwpx\)에 적용/)).toBeVisible();
  });

  test('renders KaTeX math formulas in the Math demo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /최대공약수와 최소공배수의 활용/ }).click();
    await expect(page.locator('.katex').first()).toBeVisible();
    const count = await page.locator('.katex').count();
    expect(count).toBeGreaterThan(10);
  });
});
