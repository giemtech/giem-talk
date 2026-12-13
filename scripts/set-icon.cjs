// Grava ícone e informações de versão num .exe do Windows (sem precisar de Wine)
const fs = require('fs')
const ResEdit = require('resedit')
const PELibrary = require('pe-library')

const [exePath, icoPath, version] = process.argv.slice(2)
const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true })
const res = PELibrary.NtExecutableResource.from(exe)

const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath))
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)
const groupId = groups.length ? groups[0].id : 1
const lang = groups.length ? groups[0].lang : 1033
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, lang, iconFile.icons.map((i) => i.data))

const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0]
if (vi) {
  const [a, b, c] = version.split('.').map(Number)
  vi.setFileVersion(a, b, c, 0, 1033)
  vi.setProductVersion(a, b, c, 0, 1033)
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    ProductName: 'Vubby', FileDescription: 'Vubby', CompanyName: 'Giem Tech',
    OriginalFilename: 'Vubby.exe', InternalName: 'Vubby', LegalCopyright: '© Giem Tech',
  })
  vi.outputToResourceEntries(res.entries)
}
res.outputResource(exe)
fs.writeFileSync(exePath, Buffer.from(exe.generate()))
console.log('ícone gravado em', exePath)
