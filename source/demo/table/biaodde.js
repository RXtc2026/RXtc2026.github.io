 function zhenjia(){
    var table=document.getElementById('table');
    // console.log(table);
    var length=table.rows.length;
    console.log(length);
     var newrow= table.insertRow(length);
     console.log(newrow);

     var nameCol=newrow.insertCell(0);
     var fongCol=newrow.insertCell(1);
     var bianjiCol=newrow.insertCell(2);
    console.log(newrow);
    
    nameCol.innerHTML='未命名';
    fongCol.innerHTML='无';
    bianjiCol.innerHTML=' <button>编辑</button><button>删除</button>';
 }