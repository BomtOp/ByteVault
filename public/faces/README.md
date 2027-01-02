# Face models

Both come unchanged from OpenCV's model zoo and run in the visitor's browser.

| File | Source | Licence | SHA-256 |
|---|---|---|---|
| `yunet-2023mar.onnx` finds faces | huggingface.co/opencv/face_detection_yunet | MIT | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` |
| `sface-2021dec-int8.onnx` turns a face into 128 numbers | huggingface.co/opencv/face_recognition_sface | Apache 2.0 | `2b0e941e6f16cc048c20aee0c8e31f569118f65d702914540f7bfdc14048d78a` |

Faces already read must be read again if the second model ever changes: numbers from two models can't be compared.
