import React from 'react';
import {FilePlus2,FilePenLine,Search,Globe2,ArrowRight,Link2,ChartNoAxesCombined} from 'lucide-react';
export default function StudioHome({navigate}){
 return <div className="studio-home">
  <div className="studio-welcome"><span className="studio-kicker">YOUR CONTENT WORKSPACE</span><h2>What would you like to create today?</h2><p>Research your competitors, write compelling content and improve your search visibility — all in one place.</p></div>
  <div className="studio-choice-grid">
   <button className="studio-choice" onClick={()=>navigate('studio')}><span className="studio-choice-icon"><FilePlus2 size={26}/></span><strong>Write new content</strong><span>Start with a keyword, research the competition and create a complete SEO page.</span><b>Start writing <ArrowRight size={17}/></b></button>
   <button className="studio-choice" onClick={()=>navigate('studio')}><span className="studio-choice-icon"><FilePenLine size={26}/></span><strong>Improve existing content</strong><span>Import your page, compare it with competitors and improve its SEO score.</span><b>Improve a page <ArrowRight size={17}/></b></button>
  </div>
  <section className="studio-home-section"><h3>Everything you need to grow</h3><div className="studio-feature-grid">
  <button onClick={()=>navigate('brief')}><Search size={22}/><strong>Competitor research</strong><span>Explore SERP results, topics and word counts.</span><ArrowRight size={16}/></button>
  <button onClick={()=>navigate('workspace')}><Globe2 size={22}/><strong>My websites</strong><span>Manage projects, pages and saved work.</span><ArrowRight size={16}/></button>
  <button onClick={()=>navigate('roadmap')}><Link2 size={22}/><strong>Content & internal links</strong><span>Review your website structure and opportunities.</span><ArrowRight size={16}/></button>
  <button onClick={()=>navigate('google')}><ChartNoAxesCombined size={22}/><strong>Search Console</strong><span>Connect your real Google search performance.</span><ArrowRight size={16}/></button>
  </div></section>
  <p className="studio-home-foot">Advanced research and website planning are available in the tools menu. Your existing projects and content remain unchanged.</p>
 </div>
}
