import fs from 'fs';
import path from 'path';

export function removeManagedStartupOverrides(servicePath: string) {
  if (process.env.OPENCHAMBER_MIGRATE_MANAGED_STARTUP !== '1') return;
  const directory = `${servicePath}.d`;
  for (const name of ['95-my-opencode-env.conf', '90-openchamber-runtime.conf', '90-integration-bundle.conf']) {
    const file = path.join(directory, name);
    if (fs.existsSync(file) && /managed-by:\s*(my-opencode|openchamber|integration-bundle)/i.test(fs.readFileSync(file, 'utf8'))) {
      fs.unlinkSync(file);
    }
  }
}
