# Coordinate work without changing the rig under review

## One agent

Use one brief per clip, with separate output folders for each revision. Record the source hash, timing references, intended movement, protected clips, deliverables and the command that captures and measures the result. The brief should let a reviewer identify missing evidence without reconstructing the conversation.

Finish the authoring pass and save a capture. Review the same build at display size. Then use [the defect list](defects.md) as a separate pass and write down which frames you inspected. Identify this as a self-review. An independent review requires another reviewer.

## Multiple authors

Use additional agents only when the harness and user allow it. Give each author a bounded set of files. Shared skeleton, atlas and registration changes need one owner. For an independent check, give a reviewer the brief, approved references, frozen output, metrics and captures. Let them judge these before seeing any proposed diagnosis.

For a shared build directory, wrap the entire build, publish, capture and gate in one lock on systems with Bash.

```sh
LOCK_DIR=work/.build.lock bash /path/to/spine-hero/scripts/with_lock.sh ./build_and_gate.sh wave out/wave/r2
```

The project supplies `build_and_gate.sh`. The helper waits up to `LOCK_WAIT_SECONDS`, 1200 by default, then exits on contention. It never removes an existing lock by age. Check the owner and any running processes before manually clearing an abandoned lock. Avoid nesting locks on the same directory.

## Close a revision

If a defect returns twice, investigate the source cut, pivot placement, hidden coverage, timeline units and camera registration before changing keys again. Keep the user's cost and time constraints. A review round never authorizes another media purchase.

Before integrating the revision, replay the combined build. Confirm which clips and swaps actually shipped. Keep accepted work unchanged unless the user asks for an edit. Return the bundle location, evidence, remaining worries and any decision that needs the user's eye. Follow the host project's version-control conventions.
