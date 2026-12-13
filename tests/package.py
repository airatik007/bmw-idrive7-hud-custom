"""Exercise the full packager with a synthetic SDK; never ship its output."""
from pathlib import Path
import json
import shutil
import subprocess
import tarfile
import tempfile
root = Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory(prefix='hud-package-test-') as name:
    work = Path(name)
    shutil.copytree(root / 'kit', work / 'kit', ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(root / 'apps', work / 'apps')
    sdk = work / 'oap-sdk'; sdk.mkdir()
    (sdk / 'index.js').write_text('// SYNTHETIC TEST SDK; NOT FOR INSTALLATION\n')
    (sdk / 'package.json').write_text(json.dumps({'name':'oap-sdk','version':'0.0.0-test'}))
    subprocess.run(['python3', 'kit/tools/build.py', 'vr_hud_turn'], cwd=work, check=True)
    archive = work / 'dist/vr_hud_turn@0.1.5.tgz'
    with tarfile.open(archive) as tf:
        names = tf.getnames()
        for path in ['package/package.json','package/javascript/app.js','package/javascript/request.js',
                     'package/javascript/kit/mgu.js','package/permissions.json','package/manifest.json',
                     'package/rhmiData/uiDescriptions/ID7/uiDescription.json']:
            assert path in names, path
        package = json.load(tf.extractfile('package/package.json'))
        assert package['name'] == 'vr_hud_turn' and package['version'] == '0.1.5'
        spec = json.load(tf.extractfile('package/javascript/kit/app-spec.json'))
        switches = [s for s in spec['settings'] if s['key'] in ('hud_enabled','gear_enabled')]
        assert len(switches) == 2 and all(s['type']=='bool' for s in switches)
        xml = tf.extractfile('package/rhmiData/uiDescriptions/ID7/application.xml').read().decode()
        assert xml.count('type="checkBox"') == 2
print('Full package structure passed using SYNTHETIC SDK; real SDK/build/install only on MGU Store')
