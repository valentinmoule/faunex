## Capture uses real stills; nature tools are Premium

The shutter prefers `ImageCapture.takePhoto` (full sensor) over a video frame, and native apps offer the system camera (HD) to everyone; Macro, exposure lock and Sharp+ burst stay visible to all but act only for Premium, because video frames lose the phone's photo processing.

## Live animal detection stays on-device

`useLiveAnimalDetection` runs MediaPipe EfficientDet-Lite0 locally every 400 ms, pauses when hidden or after capture, and never sends frames to a server, so the viewfinder badge costs no AI quota and little battery.
