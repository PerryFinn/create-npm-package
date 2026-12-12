import manifest from "../package.json" with { type: "json" };

export type CLIWrite = (message: string) => void;

const [command] = Object.keys(manifest.bin);
const HELP_TEXT = [`Usage: ${command} [options]`, "", "Options:", "  -h, --help  Show help"].join("\n");

export const run = (args: string[], write: CLIWrite = console.log, writeError: CLIWrite = console.error): number => {
  const unknown = args.find((arg) => arg !== "-h" && arg !== "--help");
  if (unknown !== undefined) {
    writeError(`Unknown argument: ${JSON.stringify(unknown)}\nRun '${command} --help' for usage.`);
    return 1;
  }

  write(args.length > 0 ? HELP_TEXT : `${command} cli ready`);
  return 0;
};
