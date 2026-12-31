"""TRAE / GPT-6 / 模型 ID 无法确认: validate public Elya schemas locally."""
import json
from html.parser import HTMLParser
from pathlib import Path
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

root = Path(__file__).resolve().parents[1]
schemas = root / 'authoring' / 'schemas'
registry = Registry()
for path in schemas.glob('*.json'):
    schema = json.loads(path.read_text())
    registry = registry.with_resource(schema['$id'], Resource.from_contents(schema))
manifest_schema = json.loads((schemas / 'web-pet-manifest.v2.schema.json').read_text())
Draft202012Validator(manifest_schema, registry=registry).validate(json.loads((root / 'manifest.json').read_text()))
print('PASS: public Elya manifest and presentation schemas')


class InteractionDeclarations(HTMLParser):
    # TRAE / GPT-6 / 模型 ID 无法确认: interactive ancestors override drag hits.
    def __init__(self):
        super().__init__()
        self.stack = []
        self.drags = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('data-elya-hit') == 'drag':
            assert not any(item.get('data-elya-hit') == 'interactive' for _, item in self.stack), 'Drag region covered by interactive ancestor'
            assert 'move' in attrs.get('data-elya-host-gestures', 'move').split(), 'Movable region excludes move'
            self.drags += 1
        if tag not in {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}:
            self.stack.append((tag, attrs))

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break


declarations = InteractionDeclarations()
declarations.feed((root / 'index.html').read_text())
assert declarations.drags >= 1, 'Missing movable region'
print('PASS: drag regions allow move and have no interactive ancestor')
