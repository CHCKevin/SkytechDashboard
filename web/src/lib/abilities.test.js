import { expect, test } from 'vitest';
import { ABILITIES, LEVELS } from './abilities.js';

test('reference matrix contains nine ordered dimensions and all 63 descriptions', () => {
  expect(ABILITIES.map(item => item.name)).toEqual(['程式表達力', '架構設計力', '系統整合力', '品質與測試意識', '流程與工具鏈', '維運與可靠性', '抽象與框架化能力', '系統性思維', '團隊與影響力']);
  expect(LEVELS).toHaveLength(7);
  for (const ability of ABILITIES) {
    expect(ability.descriptions).toHaveLength(7);
    expect(ability.descriptions.every(text => text.length > 5)).toBe(true);
  }
  expect(ABILITIES[0].descriptions[0]).toBe('不懂語法，不理解控制流程；修改範例後無法說明原理。');
  expect(ABILITIES[8].descriptions[6]).toContain('培育後繼人才');
});
