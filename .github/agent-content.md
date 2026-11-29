# Updating DWP-16 agent content

Copy the current numbered directory under `ai/dwp16/v1` to the next revision (for example, copy `1` to `2`). Edit the English Markdown files in the new directory. Keep existing releases available. The plugin fills `{{filterModels}}` and `{{effectGroups}}` with names from the running engine. Instance IDs, local connection URLs and machine paths belong to the plugin's private connection header.

Run `python3 .github/scripts/agent-release.py 2 1.0.2` with the new directory number and display version. Commit the new folder and updated manifest together and push to the Pages branch. To restore earlier content, publish a new revision containing it. Prompt text and guides can change independently of the plugin binary. A new native tool or a different Python client needs a compatible plugin release.
