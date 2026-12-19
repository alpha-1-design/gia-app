import { listModelTools } from '../brain/toolReference';
import type { Tool, ToolResult } from './types';

interface ScoredTool { tool: ReturnType<typeof listModelTools>[number]; score: number; }

function tokenScore(text: string, tokens: string[]): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) score += 1;
  }
  return score;
}

/**
 * Discovery tool: returns full schemas for tools that match a natural-language
 * need, so the model can load them on demand instead of receiving all 160+
 * tool schemas in every prompt (Anthropic's deferred-tool pattern).
 */
export const toolSearchTool: Tool = {
  id: 'tool_search',
  name: 'tool_search',
  description: 'Find tools by what you need to do. Returns the full definitions (id, description, arguments) for the best matching tools so you can call them directly. Use this when the task needs a tool you do not already have.',
  schema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'What you need to accomplish, in plain language (e.g. "list files in a folder" or "send an email")' },
      limit: { type: 'number', description: 'How many tools to return (default 5, max 10)' },
    },
    required: ['query'],
  },
  execute: async (args: Record<string, unknown>): Promise<ToolResult> => {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    if (!query) return { success: false, content: '', error: 'query is required' };
    const limit = Math.min(10, Math.max(1, Number(args.limit) || 5));
    const tokens = query.toLowerCase().split(/\W+/).filter((t) => t.length > 2);
    const tools = listModelTools();
    const scored: ScoredTool[] = tools
      .map((tool) => ({ tool, score: tokenScore(`${tool.id} ${tool.description}`, tokens) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.tool.id.localeCompare(b.tool.id));
    const matches = scored.slice(0, limit);
    if (matches.length === 0) {
      return {
        success: false,
        content: '',
        error: `No tools matched "${query}". Try a broader or more concrete description (e.g. "read a file", "send a message", "run a command").`,
      };
    }
    const sections = matches.map(({ tool }) => {
      const args = tool.schema
        ? Object.entries(tool.schema.properties)
            .map(([key, value]) => {
              const v = value as { type?: string; description?: string };
              return `  - ${key}${tool.schema?.required?.includes(key) ? '' : '?'}: ${v.type ?? 'any'} — ${v.description ?? ''}`.trim();
            })
            .join('\n')
        : '  none';
      const schemaJson = tool.schema ? JSON.stringify(tool.schema) : '{}';
      return `### ${tool.id}\n${tool.description}\nArguments:\n${args}\nSchema: ${schemaJson}`;
    });
    return {
      success: true,
      content: `Matched ${matches.length} tool(s) for "${query}":\n\n${sections.join('\n\n')}\n\nCall the tool by writing a fenced \`tool\` block with its id and the arguments above. If none fit, call tool_search again with different wording.`,
    };
  },
};