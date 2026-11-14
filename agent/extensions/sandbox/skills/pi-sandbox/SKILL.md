---
name: pi-sandbox
description: >
  Work on a project inside Pi's sandbox. Use when running development commands,
  accessing local services, choosing output locations, or diagnosing missing
  files, tools and network access.
---

# Work in the sandbox

Complete the project task using the available tools and permissions. Use the current project directory and the execution context supplied by the harness; do not assume the sandbox has the host's filesystem, tools, environment or network.

## When to Use

Use when executing project commands or accessing files and services through the sandbox.

## When Not to Use

This skill is unnecessary for tasks that involve no sandbox execution or resource access.

## Workflow

1. **Work within the available environment.** Keep the selected execution mode. Use authorized project and cache directories for generated files. Project write access does not imply write access to sibling directories, including external backup locations. A PATH entry does not guarantee that an executable, its symlink target or its dependencies are accessible.

2. **Use the right network address.** Determine where the service runs and its actual port.
   - `localhost` and `127.0.0.1` normally refer to the sandbox's private network. Separately configured host-port bridges may provide specific exceptions.
   - When host-loopback access is explicitly available, use `host.zerobox.internal` with the service's port to reach the host.
   - Existing authorized hostname routes may also reach host services on their configured ports.
   - Starting a listener inside the sandbox does not automatically publish it on the host.

   Use the appropriate address for your own requests. Do not rewrite the project's saved URLs merely to make an interactive request succeed. Reaching a host service does not grant access to inspect or control its process; `ss` inside the sandbox sees the sandbox's network.

3. **Choose tools according to the task.** Native file tools, browser tools and shell commands can have different execution boundaries. Use the available authorized browser tools for browser tasks when appropriate. A browser CLI launched through the shell must be accessible inside the sandbox. Do not force a particular browser package or automatically retry a blocked shell command outside the sandbox.

4. **Diagnose the actual failure.** Retain the command, exit status and relevant error. Distinguish sandbox setup or admission failures, filesystem restrictions, missing executables, connection failures and application errors. Check the exact path before interpreting `ENOENT` as a permission problem. A timeout or failing test alone does not prove sandbox causation. Tools such as `think_execute` can also impose their own input restrictions.

5. **Handle missing access explicitly.** Do not disable isolation, widen permissions, install tools or change execution mode merely to make a command pass. If the required change is not already authorized, report the intended operation, observed failure and smallest missing access. Continue independent permitted work where useful.

6. **Verify the task outcome.** Run the smallest relevant check through the intended execution path. Clean up temporary files and listeners. Report what succeeded and what remains blocked; one successful network request does not prove that the complete development workflow works. Never print credentials or secret configuration values.
