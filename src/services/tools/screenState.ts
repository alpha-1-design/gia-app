import { GIAScreenAgent } from '../GIAScreenAgent';
import { ensureScreenAgentAccess } from '../screenAgentPermission';
import type { Tool } from './types';

/**
 * Read the current screen as text plus, optionally, the accessibility tree.
 * This is the read-only half of the phone agent: it never taps or opens anything.
 * `orb_act` handles actions; the model should call this first when the target
 * is not already known, then act on a fresh screen read.
 */
export const screenStateTools: Tool[] = [
  {
    id: 'screen_state',
    name: 'Read Screen',
    description: 'Capture the current screen and return visible text and interactive elements. Use before tapping or opening something when the target is not already known. Requires the GIA Screen Agent accessibility service on Android.',
    schema: {
      type: 'object',
      properties: {
        include_elements: {
          type: 'boolean',
          description: 'Include the accessibility element tree with labels and coordinates.',
        },
      },
      required: [],
    },
    execute: async (args) => {
      try {
        const accessible = await ensureScreenAgentAccess();
        if (!accessible) {
          return {
            success: false,
            content: '',
            error: 'ACCESSIBILITY_REQUIRED: GIA opened Accessibility settings and is waiting for the GIA Screen Agent to be enabled. Enable it, then continue automatically.',
          };
        }
        const capture = await GIAScreenAgent.capture();
        const includeElements = args.include_elements === true;
        let content = `Screen: ${capture.text || '(no visible text)'}\nElements: ${capture.elementCount}`;
        if (includeElements) {
          const screen = await GIAScreenAgent.getScreenContent();
          const lines = (screen.elements ?? []).slice(0, 200).map(el => {
            const label = el.text || el.contentDescription || el.type || 'element';
            const bounds = `${el.bounds.left},${el.bounds.top} ${el.bounds.width}x${el.bounds.height}`;
            return `- ${label} [${el.type || 'node'}] ${bounds}`;
          });
          content += `\n\nElements:\n${lines.join('\n')}`;
        }
        return { success: true, content };
      } catch (err) {
        return { success: false, content: '', error: err instanceof Error ? err.message : String(err) };
      }
    },
  },
];
