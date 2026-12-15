from store import checked_core,require
from unittest import TestCase,main
class Gate(TestCase):
    picks={'pack.pdf':(42,'a')}
    protected=['watched.zip']
    def setUp(self):
        self.full={k:(10,'b') for k in self.protected+['subject.html','kits/class_tools/My_tools.html','index.html','resources.json','new.html']}
        self.full.update(self.picks)
    def test_new_file_stays(self):
        core=checked_core(self.full,self.picks,self.protected)
        self.assertIn('new.html',core)
        self.assertIn('pack.pdf',self.full)
        self.assertNotIn('pack.pdf',core)
        self.assertEqual({**core,**self.picks},self.full)
    def test_same_length_change(self):
        self.full['pack.pdf']=(42,'z')
        with self.assertRaisesRegex(ValueError,'changed'):
            checked_core(self.full,self.picks,self.protected)
    def test_missing(self):
        self.full.pop('pack.pdf')
        with self.assertRaisesRegex(ValueError,'Missing'):
            checked_core(self.full,self.picks,self.protected)
    def test_monitored(self):
        with self.assertRaisesRegex(ValueError,'monitored'):
            checked_core(self.full,{**self.picks,'watched.zip':(10,'b')},self.protected)
    def test_limit(self):
        self.full['new.html']=(1000000000,'b')
        with self.assertRaisesRegex(ValueError,'exceeds'):
            checked_core(self.full,self.picks,self.protected)
if __name__=='__main__':main()
