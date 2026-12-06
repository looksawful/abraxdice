const { stages, constructorCopy, sceneCopy } = require('../src/content/constructor.ts');
const { topbarCopy } = require('../src/content/common.ts');

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

module.exports = function renderConstructorHtml(template) {
  const copy = {
    ...sceneCopy,
    screen: constructorCopy.legacyTitle,
    brand: topbarCopy.brand,
    cart: topbarCopy.cart,
  };
  for (const { id, label, question } of stages) {
    copy[id + 'Label'] = label;
    copy[id + 'Question'] = question;
  }
  return template.replace(/\{\{copy:([a-zA-Z]+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(copy, key)) throw new Error('Unknown constructor copy key: ' + key);
    return copy[key].replace(/[&<>"']/g, character => entities[character]);
  });
};
