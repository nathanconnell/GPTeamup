# Trailglass

[Open the level editor](https://raw.githack.com/nathanconnell/GPTeamup/main/projects/trailglass/index.html) in its own Quest Browser tab and choose **Enter VR**. The same self-contained HTML works in a desktop browser. VR needs WebXR and a secure origin.

The first and third stretches start empty. Stretch 002 reuses selected art, portal geometry and parallax techniques from Nathan Connell’s Sunward · High Pines. The games are independent. The frame shows 1,000 by 450 units at default zoom. Each stretch spans five screens. The next starts after four, so neighbors share one full screen. The ruler sits on the trail plane, 0.48 m behind the glass. In VR the table matches the width of the frame and slopes up 30° from horizontal.

## Stocking a stretch

- **Box** shows the artwork assigned to the active numbered stretch. Tap a cutout to place it or drag it into the frame. Copies share one texture. Delete removes a placement. The × on a cutout releases its slot in the box once its last placement is gone.
- **Catalog** opens the shared collection. Tap a thumbnail to stock the selected box without placing anything. Dragging directly into the frame assigns and places in one edit. A check identifies artwork already in the box.
- **Import art** in the flat browser accepts still PNG, JPEG and WebP files. Use transparent PNG or WebP for cutouts. **My art** pages through imported files in either interface. Imports stay in this browser’s IndexedDB, subject to available storage. If storage is blocked they last for this session. Export before leaving. A level export carries one copy of each custom image assigned to any box, including unused box members. Images left only in the catalog stay local.

## Placing and drawing

- **Quest** — Point and hold the trigger to drag an asset or draw. Pan with the thumbstick. Squeeze the grip to recenter. The Layer button opens the depth picker. Exit VR returns to the same level.
- **Desktop** — V selects, H pans, A annotates and R requests art. Use the wheel or arrow keys to pan, [ and ] to switch stretches and 0 to recenter. Ctrl+Z undoes a change and Ctrl+Shift+Z redoes it.
- **Layer** — With nothing selected, choose a depth for the next drop. Auto uses the original asset depth. Select a placed object in the frame or Placements list, then change its layer to move that copy while keeping its center in view. Select a landscape in Placements before dragging it. The broad scenery bands line up automatically on first drop.
- **Annotate** — Pick a depth and draw a correction. Selecting an object before Annotate starts the pen on that object's layer. While drawing, only ink on the current layer is shown. Return to Select to see every layer together. Hide ink temporarily hides all current marks. Clear layer removes only ordinary notes on the chosen layer of the current stretch.
- **Shared screens** — Choose a pair under Overlaps. Tap either numbered ruler in Select mode to switch the active box in place. Gold identifies the editing owner. Props from either stretch are selectable. Release a drag outside the frame to cancel.

## Temporary annotations

**Export** writes annotations from every stretch and depth to the JSON before clearing those marks from the working level. Share that file for review. Opening an exported level also starts with a clean view. The browser cannot verify that a download was accepted or shared. Check Downloads and use **Undo** to restore the marks in one step if needed. Autosave keeps unsent marks, including notes made while images are being packaged. Pending artwork stays in **Requests** with its target location, so returning an image still works after the outline disappears.

## Requesting new artwork

1. Choose **Request art** and a layer. Trace the outline in one stroke. Describe the desired asset with the keyboard on the VR table or the text field in the browser. Save the request.
2. **Export** the level and share its JSON with the artist or assistant who will make the images. The editor never sends the level to an external service. Ordinary correction circles stay separate.
3. Each entry in the exported assetRequests array supplies the description, stretch ID, stroke ID, layer, trace, bounds, viewpoint, target coordinates and returnFile. For each request, make a tightly cropped transparent PNG with the exact returnFile name. Use **Import art** to load the returned PNGs into the same level. Matching pending requests are replaced with the images at the marked centers on the requested layers. The editor preserves proportions using the normal 25–300% scale range. Each replacement is undoable. Images that do not fit a stretch budget remain available in My art.
4. Alternatively, open **Requests** for the current stretch and use **Choose art** to fill an outline with any cutout in a box or the catalog. Remove discards an unwanted request. Export again to include the completed artwork.

## Construction and memory rules

A cutout may contain raised details. The parent determines the stretch, placement, scale and selected layer. Each detail moves with its parent and has its own relative depth for stereo viewing. Picking any part selects the entire object. One shared texture costs one slot and its full decoded size, regardless of the number of parts. This is renderer support. The image importer currently creates flat cutouts.

Every placement has a single owner. Stretches 001 and 002 cover world coordinates [0, 5000) and [4000, 9000). Their shared region is [4000, 5000). Both owners render together in depth order. A prop draws once. Dragging across the outer edge of the shared screen transfers ownership as needed. The source box keeps its artwork until explicitly released. An overlap has no separate two-object limit.

The trail, valley and grove wrap in their original direction through matching contours in the artwork. Matching landscape layers in the overlap share a continuous surface even when slightly offset. Unmatched scenery tapers toward the grid at the outer edge. Individual props keep their source transparency.

Each stretch has provisional limits of 32 distinct asset IDs, 32 MiB of decoded RGBA textures and 256 placements. Four Golden aspens consume one slot and four placements. Two boxes referencing the same artwork each count it against their own budgets. Streaming counts the union of all resident boxes and shares a single decode. Only the visible stretches and one neighboring stretch on either side request full-size images. The renderer drops unused references, closes unneeded bitmaps and discards late decode results. The estimate excludes compressed data, thumbnails, intermediate canvases, UI, framebuffers and driver overhead. Hardware profiling is still needed on Quest 3.

## Files and tests

Open restores exported levels. Version 3 stores explicit boxes and per-instance layers. Older files and local drafts migrate automatically. Unsent marks from older local drafts use the trail layer. The browser tries to save a draft locally. Keep a JSON export when switching devices, browsers or origins. Large exports may require extra memory while packaging images. The single HTML file contains 14 built-in WebP sources and their previews. Imported artwork is separate, with no fixed catalog count. Levels may contain up to 10,000 stretches.

Run the model tests with Node 20 or later from this directory.

```sh
node --test model.test.cjs
```
