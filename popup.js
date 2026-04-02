document.getElementById("btn").addEventListener("click", async () => {
  const selectorInput = document.getElementById("selector").value;
  if (!selectorInput) return alert("Please enter at least one selector");

  const selectors = selectorInput.split(",").map(s => s.trim()).filter(s => s);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: createMultiPagePDF,
    args: [selectors],
  });
});

async function createMultiPagePDF(selectors) {
  const pdf = new jspdf.jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();

  for (let i = 0; i < selectors.length; i++) {
    const selector = selectors[i];
    const el = document.querySelector(selector);
    if (!el) {
      console.warn(`Element not found: ${selector}`);
      continue;
    }

    const canvas = await html2canvas(el, {
      scale: 5,
      useCORS: true,
      logging: false
    });

    const imgData = canvas.toDataURL("image/png");
    const ratio = canvas.height / canvas.width;
    const pdfHeight = pageWidth * ratio;

    if (i > 0) pdf.addPage(); // add new page after the first element
    pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pdfHeight);
  }

  pdf.save("multi-page.pdf");
}