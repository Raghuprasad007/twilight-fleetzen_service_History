
const formatDate = (date: string, locale: string) => {
  try {
    return new Date(date).toLocaleDateString(locale);
  } catch (e) {
    return date;
  }
};

export const generatePreviewHTML = (data: any[], moduleName: string, title?: string, columns?: { key: string, header: string }[], locale: string = 'en-US') => {
    const displayColumns = columns || (data.length > 0 ? Object.keys(data[0]).map(key => ({ key, header: key })) : []);

    const tableHeaders = displayColumns.map(col => `<th>${col.header}</th>`).join('');

    const tableRows = data.map(row => {
        const cells = displayColumns.map(col => {
            let cellData = row[col.key];
            if (cellData === undefined || cellData === null) {
                cellData = '';
            } else if (typeof cellData === 'string' && (cellData.includes('T') && cellData.includes('Z') && !isNaN(new Date(cellData).getTime()))) {
                cellData = formatDate(cellData, locale);
            }
            return `<td>${cellData}</td>`
        }).join('');
        return `<tr>${cells}</tr>`;
    }).join('');

    return `
        <header class="preview-header">
          <h2>${title || `Aperçu - ${moduleName}`}</h2>
        </header>
        <div class="preview-content">
          <table>
            <thead>
              <tr>${tableHeaders}</tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          <footer class="footer">
            <p>Generated on: ${new Date().toLocaleDateString(locale)}</p>
          </footer>
        </div>
    `;
};
