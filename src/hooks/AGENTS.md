## Capture uses real stills; nature tools are Premium

The shutter prefers `ImageCapture.takePhoto` (full sensor) over a video frame, and native apps offer the system camera (HD) to everyone; Macro, exposure lock and Sharp+ burst stay visible to all but act only for Premium, because video frames lose the phone's photo processing.

## Avatar imports share a staged crop

Both profile entry points use `useAvatarCrop` and the free circular `AvatarCropDialog`; save a square JPEG only after confirmation and invalidate the account's header cache, so avatars match the preview without touching Premium capture cropping.

## The opening screen never waits for secondary data

Mon Faunex gates only on the owner's captures (explicit columns) and the local catalogue; discoverer counts, badge progress and the catalogue refresh fill in afterwards, and the feed requests suggestions alongside follows, because chained secondary reads kept the skeleton up for seconds.

