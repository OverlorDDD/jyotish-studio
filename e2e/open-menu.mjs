/** On narrow screens the site sections stand behind one button. Does nothing where they are already visible. */
export async function openMenu(page){
 const button=page.getByTestId('menu-button');
 if(!await button.isVisible())return;
 await button.click(); // waits until React has enabled it
 await page.locator('#site-menu').waitFor({state:'visible'});
}
