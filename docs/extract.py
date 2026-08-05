import re
from html.parser import HTMLParser

class MLStripper(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reset()
        self.strict = False
        self.convert_charrefs= True
        self.text = []
        self.ignore = False
    def handle_starttag(self, tag, attrs):
        if tag in ('style', 'script', 'head'):
            self.ignore = True
    def handle_endtag(self, tag):
        if tag in ('style', 'script', 'head'):
            self.ignore = False
    def handle_data(self, d):
        if not self.ignore:
            self.text.append(d)
    def get_data(self):
        return ''.join(self.text)

with open('Talentyug backend assessment.html', 'r', encoding='utf-8') as f:
    html_content = f.read()

s = MLStripper()
s.feed(html_content)
text = s.get_data()
text = re.sub(r'\n\s*\n', '\n\n', text)

with open('clean_assessment.txt', 'w', encoding='utf-8') as f:
    f.write(text)
