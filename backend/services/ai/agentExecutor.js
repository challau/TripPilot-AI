import { registry } from './toolRegistry.js';

export async function executeTool(call, trip) {
  try {
    const { name, arguments: args } = call.function;
    if (!Object.hasOwn(registry, name) || typeof args !== 'string' || args.length > 4000) throw new Error('Unknown tool or invalid arguments.');
    const tool = registry[name];
    const input = tool.input.parse(JSON.parse(args));
    const output = tool.output.parse(await tool.run(input, trip));
    const result = JSON.stringify(output);
    if (result.length > 16_000) return JSON.stringify({ available: false, reason: 'The tool returned too much data.' });
    return result;
  } catch {
    return JSON.stringify({ available: false, reason: 'Tool unavailable or arguments could not be validated.' });
  }
}
