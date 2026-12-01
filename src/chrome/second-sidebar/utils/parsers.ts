export interface ParsedFunction {
  name: string;
  func: Function;
}

export function parseFunction(functionSource: string): ParsedFunction {
  const matches = [...functionSource.matchAll(/function\s(.*)\((.*)\)/gim)];
  const groups = matches[0];
  const name = groups[1];
  const args = groups.slice(2);
  const body = functionSource.split("\n").slice(1, -1).join("\n");
  return { name, func: new Function(...args, body) };
}
