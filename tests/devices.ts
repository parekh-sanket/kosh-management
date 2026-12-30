/** Phones the app has to look right on. The size is what the app gets on the Home Screen, in CSS pixels: on an iPhone the whole screen with
    room for the clock (top) and the bar at the bottom, on Android what is left between its own bars. A large "display size" in the settings
    of an Android makes it smaller. */
export interface Device { name: string; width: number; height: number; top?: number; bottom?: number; scale: number; android?: true }
const iPhone = (name: string, width: number, height: number, top: number, bottom: number, scale = 3): Device => ({ name, width, height, top, bottom, scale })
const android = (name: string, width: number, height: number, scale = 3, bottom = 0): Device => ({ name, width, height, scale, bottom, android: true })
export const devices: Device[] = [
  iPhone('iPhone SE 1', 320, 568, 20, 0, 2), iPhone('iPhone SE 3', 375, 667, 20, 0, 2), iPhone('iPhone 8 Plus', 414, 736, 20, 0), iPhone('iPhone 13 mini', 375, 812, 50, 34),
  iPhone('iPhone 11', 414, 896, 48, 34, 2), iPhone('iPhone 14', 390, 844, 47, 34), iPhone('iPhone 14 Plus', 428, 926, 47, 34), iPhone('iPhone 15 Pro', 393, 852, 59, 34), iPhone('iPhone 15 Pro Max', 430, 932, 59, 34),
  iPhone('iPhone 17', 402, 874, 62, 34), iPhone('iPhone Air', 420, 912, 68, 34), iPhone('iPhone 17 Pro Max', 440, 956, 62, 34), iPhone('Safari with its bars', 393, 660, 0, 0),
  android('Very small Android', 320, 520, 1.5), android('Cheap Android', 360, 592, 2), android('Samsung S25 with buttons', 360, 708), android('Samsung S25', 360, 732), android('Samsung S25 with a large display', 320, 638, 3.4),
  android('Samsung S25 plus', 384, 784, 3.75), android('Samsung S25 Ultra', 412, 838, 3.5), android('Samsung S25 Ultra to the edge', 412, 867, 3.5, 24), android('Samsung A15', 384, 784, 2.8), android('Samsung Z Flip', 393, 900, 2.75),
  android('Samsung Z Fold 6 closed', 323, 744), android('Samsung Z Fold 7 closed', 411, 912, 2.6), android('Samsung Z Fold 7 open', 750, 784, 2.6), android('Old Fold closed', 280, 600), android('Pixel 9', 412, 868, 2.6), android('Pixel 9 Pro XL', 448, 946), android('Pixel Fold open', 692, 669),
  android('OnePlus 13', 412, 854, 3.5), android('OnePlus 13 with small letters', 480, 1000), android('Realme and Oppo', 360, 740), android('Vivo', 394, 812, 2.75), android('Redmi and Poco', 393, 799, 2.75), android('Xiaomi 15', 400, 835), android('Xiaomi with a large display', 340, 690, 3.2),
  android('Chrome with its address bar', 360, 616), android('Half of the screen', 412, 420), android('Tablet', 800, 1230, 2),
]
