// 神盾计划 UI 定制
(function() {
  function hideUnwantedMenus() {
    // Hide menu items containing these keywords
    const hideKeywords = ['题库中心', '我的笔记', '练习', '考试'];
    const menuItems = document.querySelectorAll('.ant-menu-item, .ant-menu-submenu-title, [class*="menu-item"], [class*="nav-item"]');
    menuItems.forEach(item => {
      const text = item.textContent || '';
      if (hideKeywords.some(kw => text.includes(kw))) {
        item.style.display = 'none';
      }
    });
    
    // Also try to hide sidebar sections
    const sidebar = document.querySelector('[class*="sidebar"], [class*="sider"], [class*="aside"]');
    if (sidebar) {
      const links = sidebar.querySelectorAll('a, [role="menuitem"]');
      links.forEach(link => {
        const text = link.textContent || '';
        if (hideKeywords.some(kw => text.includes(kw))) {
          link.closest('li, [class*="item"]') && (link.closest('li, [class*="item"]').style.display = 'none');
        }
      });
    }
  }
  
  // Run on load and periodically (SPA navigation)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { hideUnwantedMenus(); setInterval(hideUnwantedMenus, 2000); });
  } else {
    hideUnwantedMenus();
    setInterval(hideUnwantedMenus, 2000);
  }
})();
