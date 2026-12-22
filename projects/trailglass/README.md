# Trailglass

[Open the editor](https://raw.githack.com/nathanconnell/GPTeamup/main/projects/trailglass/index.html) in a top-level Quest Browser tab and choose **Enter VR**. You can also open the self-contained index.html on a desktop. VR requires WebXR and a secure origin.

The initial level has three stretches. The first and third are empty. The second reuses selected artwork, portal geometry and parallax techniques from Nathan Connell’s Sunward · High Pines. The original game stays independent. At default zoom the frame shows 1,000 by 450 editor units. Each stretch spans five screens (5,000 units). New stretches begin every four screens, so each adjacent pair shares one entire screen. The horizontal guide and ink share the trail’s depth of 0.48 m behind the frame. The VR table is as wide as the frame and inclined 30° above horizontal.

## Editing

- **Quest** — Point and hold the trigger to move an asset from the table into the scene. The thumbstick scrolls the trail. Squeeze the grip to recenter. Select an ink color and draw with the trigger. Exit VR returns to the same level.
- **Desktop** — Drag from the library or click an asset to add it. V selects, H pans and A annotates. The mouse wheel or arrow keys pan. Use [ and ] to jump between stretches and 0 to restore the default view. Ctrl+Z undoes a change and Ctrl+Shift+Z redoes it.
- **Shared screens** — Click a pair such as 001 – 002 under Overlaps. Two numbered rulers appear. Select either ruler to choose the owner without moving the camera. In the shared screen you can drag and select props belonging to either stretch. Gold identifies the active one.
- **Scenery** — Broad landscape layers snap into alignment on drop. Select one in the Placements list before dragging it. Trees and plants can be moved directly. Release outside the frame to cancel a drag. A stroke belongs to the stretch where it starts.
- **Saving** — Export a JSON level to keep or share placements and ink. Open restores an exported level against the embedded catalog. The editor tries to save the latest draft locally. Embedded previews can disable storage. Start in a standalone tab before editing in VR. No edits are sent to GitHub.

## Construction rules

Every placement has one owner. Stretches 001 and 002 cover world coordinates [0, 5000) and [4000, 9000). Their shared region is [4000, 5000). Both owners render in one depth order. A prop is placed and drawn once. Dragging or resizing near the outside of the shared screen transfers ownership when needed to keep the sprite intact. An overlap has no separate two-object limit.

Scenery uses repeating artwork across its full stretch. Matching layers share a single continuous image in the overlap. Different placements of the same landscape interpolate their texture coordinates. An unmatched landscape tapers toward the empty grid at its outer edge. Trees and plants stay opaque wherever the source is opaque.

The prototype limits each stretch to 32 unique assets, 32 MiB of decoded RGBA texture data and 256 individual placements. One Golden aspen placed four times uses one unique asset slot and four placement slots. Each owner budgets its own distinct references. Streaming reports the union across all loaded stretches, so even a texture used by both owners is decoded once. The separate placement cap limits drawing work. All limits are provisional pending Quest profiling. Memory estimates exclude thumbnails, framebuffers, UI, compressed data and driver overhead.

Only the visible range and one neighbor on each side request decoded full-resolution artwork. The editor closes unneeded ImageBitmaps and discards late decodes. This small build embeds all compressed WebP sources, previews and level metadata. Large future catalogs will need separate, lazy-loaded files. The v2 file format uses horizontal coordinates local to each wide stretch. V1 levels and drafts are automatically mapped into their center screens on load. Imported levels support up to 10,000 stretches. Adding new stretches through the interface and gameplay are outside this first editor build.

## Source and tests

The single HTML entry point contains named sections for the catalog, starter placements, data model, XR bridge and shared editor. Asset IDs use descriptive lowercase words separated by hyphens. Keep the IDs stable when changing display names. Run the tests in this directory with Node 20 or later.

```sh
node --test model.test.cjs
```

Hardware testing is still needed for frame rate, controller comfort, and the cost of per-eye texture updates on Quest 3.
