import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MarkdownRenderer from '../MarkdownRenderer';

describe('MarkdownRenderer — tables', () => {
  it('parses bold syntax inside table headers and cells instead of showing literal asterisks', () => {
    const content = [
      '| Component | Status |',
      '| --- | --- |',
      '| **Battery** | 77% — healthy |',
      '| **Network** | Online via **4G** |',
    ].join('\n');

    const { container } = render(<MarkdownRenderer content={content} />);

    // The literal markdown markers should be gone...
    expect(container.textContent).not.toContain('**Battery**');
    expect(container.textContent).not.toContain('**Network**');
    expect(container.textContent).not.toContain('**4G**');

    // ...and actually rendered as <strong> elements.
    const strongTexts = Array.from(container.querySelectorAll('strong')).map(el => el.textContent);
    expect(strongTexts).toContain('Battery');
    expect(strongTexts).toContain('Network');
    expect(strongTexts).toContain('4G');
  });

  it('still renders plain table cells without emphasis correctly', () => {
    const content = [
      '| A | B |',
      '| --- | --- |',
      '| one | two |',
    ].join('\n');
    const { container } = render(<MarkdownRenderer content={content} />);
    expect(container.textContent).toContain('one');
    expect(container.textContent).toContain('two');
  });
});

it('renders underscore emphasis without leaving markdown markers', () => {
  const { container } = render(<MarkdownRenderer content="Last updated: _October 2026_" />);
  expect(container.querySelector('em')?.textContent).toBe('October 2026');
  expect(container.textContent).not.toContain('_');
});

describe('MarkdownRenderer — code, links, lists', () => {
  it('renders fenced code, inline code, links and lists', () => {
    const content = [
      'Use `npm run build` first.',
      '',
      '```ts',
      'const x: number = 1;',
      '```',
      '',
      'See [the docs](https://example.com).',
      '',
      '- one',
      '- two',
    ].join('\n');

    const { container } = render(<MarkdownRenderer content={content} />);
    expect(container.querySelector('pre code')).toBeTruthy();
    expect(container.querySelector('code')?.textContent).toContain('npm run build');
    const link = container.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com');
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  it('does not render raw HTML as active markup', () => {
    const { container } = render(<MarkdownRenderer content={'<script>alert(1)</script>'} />);
    expect(container.querySelector('script')).toBeNull();
  });
});
