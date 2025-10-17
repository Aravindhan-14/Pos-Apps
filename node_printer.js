const escpos = require('escpos');
escpos.USB = require('escpos-usb');

const device = new escpos.USB();
const printer = new escpos.Printer(device);

device.open(function(error) {
  if (error) {
    console.error("Printer connection error:", error);
    return;
  }

  printer
    .align('CT')
    .text("T SHIRT MART")
    .text("Address")
    .text("----------------------------")
    .text("COLLAR T-SHIRT FULL PANT (2YR - 3YR)   ₹280.00")
    .text("----------------------------")
    .text("TOTAL: ₹ 280.00")
    .text("Thank you — Visit Again!")
    .cut()
    .close();
});
