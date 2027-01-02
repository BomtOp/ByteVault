# Face models

Both run in the visitor's browser.

| File | Source | Licence | SHA-256 |
|---|---|---|---|
| `yunet-2023mar.onnx` finds faces | huggingface.co/opencv/face_detection_yunet, unchanged | MIT | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` |
| `auraface-v1-int8.onnx` turns a face into 512 numbers | `glintr100.onnx` from huggingface.co/fal/AuraFace-v1, made four times smaller (see below) | Apache 2.0 | `de26c8d8fd3da87091724f2d5795a214139ad63fc883a2ebd9a7467f56dcd949` |

AuraFace was changed from 32-bit to 8-bit numbers with onnxruntime's `quantize_static` (QDQ, per channel, opset 17). The original's numbers and these can be compared: on 1,040 faces they agree at 0.989 on average.

Faces already read must be read again if the second model ever changes: numbers from two different models can't be compared.
