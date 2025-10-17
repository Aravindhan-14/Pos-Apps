const escpos = require('escpos');
escpos.USB = require('escpos-usb');

// List all connected USB ESC/POS printers
const printers = escpos.USB.findPrinter();

if (printers.length === 0) {
  console.log("❌ No printer found! If you are using Windows, please install the libusb driver using Zadig.");
} else {
  console.log("✅ Printers detected:");
  console.log(printers);
}
