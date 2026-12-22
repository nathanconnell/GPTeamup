# Trailglass

[Open the editor](https://raw.githack.com/nathanconnell/GPTeamup/main/projects/trailglass/index.html) in a top-level Quest Browser tab and choose **Enter VR**. You can also open the self-contained index.html on a desktop. VR requires WebXR and a secure origin.

The initial level has three stretches. The first and third are empty. The second reuses selected artwork, portal geometry and parallax techniques from Nathan Connell’s Sunward · High Pines. The original game stays independent. Each stretch measures 1,000 by 450 editor units at default zoom. The horizontal guide and ink share the trail’s depth of 0.48 m behind the frame. The VR table is as wide as the frame and inclined 30° above horizontal.

## Editing

- **Quest** — Point and hold the trigger to move an asset from the table into the scene. The thumbstick scrolls the trail. Squeeze the grip to recenter. Select an ink color and draw with the trigger. Exit VR returns to the same level.
- **Desktop** — Drag from the library or click an asset to add it. V selects, H pans and A annotates. The mouse wheel or arrow keys pan. Use [ and ] to jump between stretches and 0 to restore the default view. Ctrl+Z undoes a change and Ctrl+Shift+Z redoes it.
- **Scenery** — Broad landscape layers snap into alignment on drop. Select one in the placed list before dragging it. Trees and plants can be moved directly. Release outside the frame to cancel a drag. A stroke belongs to the stretch where it starts.
- **Saving** — Export a JSON level to keep or share placements and ink. Open restores an exported level against the embedded catalog. The editor tries to save the latest draft locally. Embedded previews can disable storage. Start in a standalone tab before editing in VR. No edits are sent to GitHub.

## Construction rules

Each placement references one named asset in its own stretch. All rendering is clipped at the projected trail boundaries. Repeated textures share a single decoded image. The prototype caps each stretch at 32 placements and 32 MiB of decoded RGBA texture data. These are working limits pending Quest profiling. The table and sidebar report a texture estimate, excluding thumbnails, framebuffers, UI, compressed data and driver overhead.

Only the visible range and one neighbor on each side request decoded full-resolution artwork. The editor closes unneeded ImageBitmaps and discards late decodes. This small build embeds all compressed WebP sources, previews and level metadata. Large future catalogs will need separate, lazy-loaded files. Imported v1 levels support up to 10,000 stretches. Adding new stretches through the interface and gameplay are outside this first editor build.

## Source and tests

The single HTML entry point contains named sections for the catalog, starter placements, data model, XR bridge and shared editor. Asset IDs use descriptive lowercase words separated by hyphens. Keep the IDs stable when changing display names. Run the tests in this directory with Node 20 or later.

```sh
node --test model.test.cjs
```

Hardware testing is still needed for frame rate, controller comfort, and the cost of per-eye texture updates on Quest 3.
