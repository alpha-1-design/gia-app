import { describe, it, expect, vi, beforeEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const readFileMock = vi.fn();
const ensureAvailableMock = vi.fn();
const writeFileMock = vi.fn();
const execMock = vi.fn();
const deleteMock = vi.fn();
const downloadUrlMock = vi.fn();
vi.mock('../../SandboxService', () => ({
  default: {
    readFile: (...args: unknown[]) => readFileMock(...args),
    ensureAvailable: (...args: unknown[]) => ensureAvailableMock(...args),
    writeFile: (...args: unknown[]) => writeFileMock(...args),
    exec: (...args: unknown[]) => execMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
    downloadUrl: (...args: unknown[]) => downloadUrlMock(...args),
  },
}));

const { describeDownload, getFileBlob, filegenTools } = await import('../filegen');

describe('filegen', () => {
  beforeEach(() => {
    readFileMock.mockReset();
    ensureAvailableMock.mockReset();
    writeFileMock.mockReset();
    execMock.mockReset();
    deleteMock.mockReset();
    downloadUrlMock.mockReset();
  });

  describe('describeDownload', () => {
    it('renders a real markdown link when a download URL is available', () => {
      const line = describeDownload('report.pdf', 'http://localhost:3081/fs/download?path=report.pdf');
      expect(line).toBe('[⬇ Download report.pdf](http://localhost:3081/fs/download?path=report.pdf)');
    });

    it('gives an honest, non-broken message when no download URL is available (native fallback)', () => {
      const line = describeDownload('report.pdf', null);
      expect(line).not.toContain('](null)');
      expect(line).not.toContain('undefined');
      expect(line.toLowerCase()).toContain('download_file');
      expect(line).toContain('report.pdf');
    });
  });

  describe('getFileBlob', () => {
    it('fetches from the download URL when one is available', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        blob: async () => new Blob(['remote content']),
      });
      vi.stubGlobal('fetch', fetchMock);

      const blob = await getFileBlob('report.pdf', 'http://localhost:3081/fs/download?path=report.pdf');
      expect(fetchMock).toHaveBeenCalledWith('http://localhost:3081/fs/download?path=report.pdf');
      expect(blob.size).toBeGreaterThan(0);
      vi.unstubAllGlobals();
    });

    it('reads the file content directly through the sandbox (native fallback) when there is no URL', async () => {
      readFileMock.mockResolvedValue('native file content');
      const blob = await getFileBlob('report.pdf', null);
      expect(readFileMock).toHaveBeenCalledWith('report.pdf');
      const text = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsText(blob);
      });
      expect(text).toBe('native file content');
    });

    it('throws a clear error when the remote fetch fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
      await expect(getFileBlob('missing.pdf', 'http://localhost:3081/fs/download?path=missing.pdf')).rejects.toThrow(/not found|inaccessible/i);
      vi.unstubAllGlobals();
    });
  });

  it('generates a valid PDF using the embedded Python script', async () => {
    const files = new Map<string, string>();
    const outputDir = mkdtempSync(join(tmpdir(), 'gia-filegen-'));
    let outputPath = '';
    ensureAvailableMock.mockResolvedValue(true);
    writeFileMock.mockImplementation(async (path: string, content: string) => {
      files.set(path, content);
    });
    deleteMock.mockResolvedValue(undefined);
    downloadUrlMock.mockReturnValue(null);
    execMock.mockImplementation(async () => {
      const script = [...files.entries()].find(([path]) => path.endsWith('/gen_pdf.py'))?.[1];
      const input = [...files.entries()].find(([path]) => path.endsWith('_input.json'))?.[1];
      if (!script || !input) throw new Error('PDF generator inputs were not provisioned');

      const args = JSON.parse(input) as { filename: string };
      outputPath = join(outputDir, args.filename);
      args.filename = outputPath;
      const result = spawnSync('python3', ['-c', script], {
        input: JSON.stringify(args),
        encoding: 'utf8',
      });
      if (result.error) throw result.error;
      return { stdout: result.stdout, stderr: result.stderr, exitCode: result.status ?? 1 };
    });

    try {
      const generateFile = filegenTools.find((tool) => tool.id === 'generate_file');
      if (!generateFile) throw new Error('generate_file tool is not registered');
      const result = await generateFile.execute({
        format: 'pdf',
        filename: 'report.pdf',
        title: 'Test report',
        content: 'Generated PDF content.',
      });

      expect(result.success).toBe(true);
      const pdf = readFileSync(outputPath);
      expect(pdf.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4');
      expect(pdf.subarray(-6).toString('ascii')).toBe('%%EOF\n');
    } finally {
      rmSync(outputDir, { recursive: true, force: true });
    }
  });
});
