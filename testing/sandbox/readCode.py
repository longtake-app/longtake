"""Reads the code that the program drew, as the camera of a phone does: `code.json address.txt`.

It is another maker's reader, so that our own drawing cannot agree with itself by mistake.
"""
import json
import re
import sys

import cv2
import numpy

SQUARE = 8
EDGE = 4

drawn, answer = sys.argv[1:]
with open(drawn, encoding='utf-8') as file:
    code = json.load(file)
size = code['size'] + 2 * EDGE
squares = numpy.full((size, size), 255, numpy.uint8)
for across, down in re.findall(r'M(\d+) (\d+)h1v1h-1z', code['drawing']):
    squares[int(down) + EDGE, int(across) + EDGE] = 0
picture = numpy.kron(squares, numpy.ones((SQUARE, SQUARE), numpy.uint8))
address, _, _ = cv2.QRCodeDetector().detectAndDecode(picture)
with open(answer, 'w', encoding='utf-8') as file:
    file.write(address or 'nothing was read')
